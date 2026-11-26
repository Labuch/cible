// Package cible implémente l'engine serveur du jeu « Cible » : une question
// (« Cite une capitale européenne »), chacun son tour, 5 secondes pour
// répondre à voix haute. Ce sont les autres joueurs qui jugent : Valider
// passe la main au suivant, Erreur élimine. Sans validation à temps :
// éliminé. Le dernier joueur en lice gagne la manche.
package cible

import (
	"encoding/json"
	"fmt"
	"sort"
	"strings"
	"time"
	"unicode/utf8"

	"github.com/Labuch/wsgame"
)

const (
	GameMode        = "cible"
	MaxPlayers      = 8 // limite de ws-game.player_slots
	DefaultQuestion = "Cite une capitale européenne"
	TurnTime        = 5 * time.Second
	// Grace absorbe la latence réseau : un « Valider » parti à la dernière
	// milliseconde reste accepté.
	Grace = 300 * time.Millisecond
	// staleAfter : au-delà, une échéance dépassée vient d'un redémarrage du
	// serveur (minuteur perdu) et le tour est relancé plutôt que sanctionné.
	staleAfter = 2 * time.Second

	maxNameLen     = 20
	maxQuestionLen = 140
)

const (
	PhaseLobby    = "lobby"
	PhasePlaying  = "playing"
	PhaseFinished = "finished"
)

const (
	ReasonTimeout = "timeout" // personne n'a validé à temps
	ReasonError   = "error"   // un autre joueur a déclaré la réponse fausse
	KindValid     = "valid"
)

// ─── State ────────────────────────────────────────────────────────────────────

type Player struct {
	Number    int    `json:"number"`
	Name      string `json:"name"`
	Connected bool   `json:"connected"`
	Alive     bool   `json:"alive"` // encore en lice dans la manche
	Score     int    `json:"score"` // manches gagnées
}

// Out : élimination dans la manche en cours.
type Out struct {
	Player int    `json:"player"`
	Reason string `json:"reason"`
	By     int    `json:"by,omitempty"`
}

// Event : dernier jugement de la manche (réponse validée, refusée ou temps
// écoulé), affiché brièvement sur tous les écrans.
type Event struct {
	Kind   string `json:"kind"` // KindValid, ReasonError ou ReasonTimeout
	Player int    `json:"player"`
	By     int    `json:"by,omitempty"` // joueur qui a validé ou refusé
}

type State struct {
	Phase    string   `json:"phase"`
	Host     int      `json:"host"`
	Players  []Player `json:"players"` // trié par numéro
	Question string   `json:"question"`
	TurnMs   int64    `json:"turnMs"`
	Round    int      `json:"round"`
	Turn     int      `json:"turn"`     // joueur dont c'est le tour de répondre
	TurnID   int      `json:"turnId"`   // écarte les jugements visant un tour révolu
	Deadline int64    `json:"deadline"` // fin du tour, ms epoch serveur
	Count    int      `json:"count"`    // réponses validées dans la manche
	Last     *Event   `json:"last"`
	Out      []Out    `json:"out"`
	Winner   int      `json:"winner"`
}

func load(raw json.RawMessage) *State {
	s := &State{}
	if len(raw) == 0 || json.Unmarshal(raw, s) != nil || s.Phase == "" {
		s = &State{Phase: PhaseLobby, Question: DefaultQuestion}
	}
	if s.TurnMs == 0 {
		s.TurnMs = TurnTime.Milliseconds()
	}
	return s
}

// ─── Engine ───────────────────────────────────────────────────────────────────

type action struct {
	Action   string `json:"action"`
	Name     string `json:"name"`
	Question string `json:"question"`
	TurnID   int    `json:"turnId"`
}

// stateMessage est diffusé à tous après chaque changement. ServerNow permet
// aux clients de caler leur compte à rebours sur l'horloge du serveur.
type stateMessage struct {
	Action    string          `json:"action"`
	State     json.RawMessage `json:"state"`
	ServerNow int64           `json:"serverNow"`
}

type Engine struct {
	now func() time.Time
}

func NewEngine() *Engine { return &Engine{now: time.Now} }

func (e *Engine) OnRoomCreate(config *wsgame.RoomConfig) { config.MaxPlayers = MaxPlayers }

func (e *Engine) RoleFor(wsgame.RoomConfig, int) string { return "" }

func (e *Engine) HandleAction(ctx wsgame.ActionContext) wsgame.EngineResult {
	var a action
	if json.Unmarshal(ctx.RawPayload, &a) != nil {
		return wsgame.EngineResult{}
	}
	s := load(ctx.CurrentState)
	now := e.now()
	p := ctx.PlayerNumber

	var timer time.Duration
	var ok bool
	switch a.Action {
	case "hello":
		timer, ok = s.hello(p, a.Name, now)
	case "setQuestion":
		ok = s.setQuestion(p, a.Question)
	case "start":
		timer, ok = s.start(p, now)
	case "validate":
		timer, ok = s.judge(p, a.TurnID, true, now)
	case "reject":
		timer, ok = s.judge(p, a.TurnID, false, now)
	case "abort":
		timer, ok = s.abort(p)
	}
	if !ok {
		return wsgame.EngineResult{}
	}
	return result(s, timer, now)
}

func (e *Engine) OnPlayerLeave(p int, current json.RawMessage) wsgame.EngineResult {
	if len(current) == 0 {
		return wsgame.EngineResult{}
	}
	s := load(current)
	pl := s.player(p)
	if pl == nil {
		return wsgame.EngineResult{}
	}
	pl.Connected = false
	return result(s, 0, e.now())
}

// OnTimer : personne n'a validé la réponse du joueur en cours à temps.
func (e *Engine) OnTimer(current json.RawMessage) wsgame.EngineResult {
	s := load(current)
	now := e.now()
	if s.Phase != PhasePlaying {
		return wsgame.EngineResult{}
	}
	if now.UnixMilli() < s.Deadline {
		return wsgame.EngineResult{Timer: s.untilDeadline(now)}
	}
	s.eliminate(s.Turn, ReasonTimeout, 0)
	return result(s, s.advance(s.Turn, now), now)
}

func result(s *State, timer time.Duration, now time.Time) wsgame.EngineResult {
	if s.Players == nil {
		s.Players = []Player{}
	}
	if s.Out == nil {
		s.Out = []Out{}
	}
	state, err := json.Marshal(s)
	if err != nil {
		return wsgame.EngineResult{}
	}
	msg, err := json.Marshal(stateMessage{Action: "state", State: state, ServerNow: now.UnixMilli()})
	if err != nil {
		return wsgame.EngineResult{}
	}
	return wsgame.EngineResult{
		NewState: state,
		Messages: []wsgame.Message{{Target: wsgame.TargetAll, Payload: msg}},
		Timer:    timer,
	}
}

// ─── Actions ──────────────────────────────────────────────────────────────────

func (s *State) hello(p int, name string, now time.Time) (time.Duration, bool) {
	if s.player(p) == nil {
		// Nouvel arrivant : il jouera à partir de la prochaine manche.
		s.Players = append(s.Players, Player{Number: p})
		sort.Slice(s.Players, func(i, j int) bool { return s.Players[i].Number < s.Players[j].Number })
	}
	pl := s.player(p)
	pl.Name = cleanName(name, p)
	pl.Connected = true
	// L'hôte est le créateur de la room (joueur 1), même s'il entre son prénom après les autres.
	if s.Host == 0 || p < s.Host {
		s.Host = p
	}
	if s.Phase != PhasePlaying {
		return 0, true
	}
	// Réarme le minuteur, perdu si le serveur a redémarré en cours de tour.
	if now.UnixMilli() > s.Deadline+(Grace+staleAfter).Milliseconds() {
		s.startTurn(s.Turn, now)
	}
	return s.untilDeadline(now), true
}

func (s *State) setQuestion(p int, q string) bool {
	q = strings.Join(strings.Fields(q), " ")
	if !s.betweenRounds() || !s.canManage(p) || q == "" {
		return false
	}
	s.Question = truncate(q, maxQuestionLen)
	return true
}

func (s *State) start(p int, now time.Time) (time.Duration, bool) {
	if !s.betweenRounds() || !s.canManage(p) || s.Question == "" {
		return 0, false
	}
	var alive []int
	for i := range s.Players {
		pl := &s.Players[i]
		pl.Alive = pl.Connected
		if pl.Alive {
			alive = append(alive, pl.Number)
		}
	}
	if len(alive) < 2 {
		return 0, false
	}
	s.Round++
	s.Phase = PhasePlaying
	s.Count, s.Winner = 0, 0
	s.Last = nil
	s.Out = []Out{}
	s.TurnMs = TurnTime.Milliseconds()
	// Le premier à répondre change à chaque manche.
	s.startTurn(alive[(s.Round-1)%len(alive)], now)
	return s.untilDeadline(now), true
}

// judge : un autre joueur que celui qui répond déclare la réponse juste
// (la main passe au suivant) ou fausse (le joueur est éliminé). Le premier
// jugement reçu l'emporte : les suivants visent un tour révolu et sont ignorés.
// Les joueurs hors jeu peuvent toujours juger.
func (s *State) judge(p, turnID int, valid bool, now time.Time) (time.Duration, bool) {
	if s.Phase != PhasePlaying || p == s.Turn || s.player(p) == nil || turnID != s.TurnID ||
		now.UnixMilli() > s.Deadline+Grace.Milliseconds() {
		return 0, false
	}
	if !valid {
		s.eliminate(s.Turn, ReasonError, p)
		return s.advance(s.Turn, now), true
	}
	s.Count++
	s.Last = &Event{Kind: KindValid, Player: s.Turn, By: p}
	return s.advance(s.Turn, now), true
}

// abort : l'hôte interrompt la manche et revient au salon.
func (s *State) abort(p int) (time.Duration, bool) {
	if s.Phase != PhasePlaying || !s.canManage(p) {
		return 0, false
	}
	s.Phase = PhaseLobby
	s.Turn = 0
	for i := range s.Players {
		s.Players[i].Alive = false
	}
	return wsgame.StopTimer, true
}

// ─── Helpers ──────────────────────────────────────────────────────────────────

func (s *State) betweenRounds() bool {
	return s.Phase == PhaseLobby || s.Phase == PhaseFinished
}

// canManage : l'hôte choisit la question et lance les manches ; s'il est
// déconnecté, n'importe quel joueur prend le relais.
func (s *State) canManage(p int) bool {
	if p == s.Host {
		return true
	}
	host := s.player(s.Host)
	return host == nil || !host.Connected
}

func (s *State) player(n int) *Player {
	for i := range s.Players {
		if s.Players[i].Number == n {
			return &s.Players[i]
		}
	}
	return nil
}

func (s *State) aliveCount() int {
	n := 0
	for _, pl := range s.Players {
		if pl.Alive {
			n++
		}
	}
	return n
}

// nextAlive : premier joueur en lice après `from`, en bouclant.
func (s *State) nextAlive(from int) int {
	var first, next int
	for _, pl := range s.Players {
		if !pl.Alive {
			continue
		}
		if first == 0 {
			first = pl.Number
		}
		if next == 0 && pl.Number > from {
			next = pl.Number
		}
	}
	if next != 0 {
		return next
	}
	return first
}

func (s *State) eliminate(p int, reason string, by int) {
	if pl := s.player(p); pl != nil {
		pl.Alive = false
	}
	s.Out = append(s.Out, Out{Player: p, Reason: reason, By: by})
	s.Last = &Event{Kind: reason, Player: p, By: by}
}

// advance passe la main au joueur suivant `from`, ou termine la manche
// s'il ne reste qu'un joueur en lice.
func (s *State) advance(from int, now time.Time) time.Duration {
	if s.aliveCount() <= 1 {
		return s.finish()
	}
	s.startTurn(s.nextAlive(from), now)
	return s.untilDeadline(now)
}

func (s *State) startTurn(p int, now time.Time) {
	s.Turn = p
	s.TurnID++
	s.Deadline = now.UnixMilli() + s.TurnMs
}

func (s *State) finish() time.Duration {
	s.Phase = PhaseFinished
	s.Turn = 0
	s.Winner = 0
	for i := range s.Players {
		if s.Players[i].Alive {
			s.Players[i].Score++
			s.Winner = s.Players[i].Number
		}
	}
	return wsgame.StopTimer
}

// untilDeadline : délai du minuteur serveur (échéance + grâce).
func (s *State) untilDeadline(now time.Time) time.Duration {
	d := time.Duration(s.Deadline-now.UnixMilli())*time.Millisecond + Grace
	return max(d, time.Millisecond)
}

func cleanName(name string, p int) string {
	name = strings.Join(strings.Fields(name), " ")
	if name == "" {
		return fmt.Sprintf("Joueur %d", p)
	}
	return truncate(name, maxNameLen)
}

func truncate(s string, n int) string {
	if utf8.RuneCountInString(s) <= n {
		return s
	}
	return string([]rune(s)[:n])
}
