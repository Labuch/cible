package cible

import (
	"encoding/json"
	"fmt"
	"testing"
	"time"

	"github.com/Labuch/wsgame"
)

// game pilote l'engine comme le ferait une room, avec une horloge simulée.
type game struct {
	t     *testing.T
	eng   *Engine
	clock time.Time
	state json.RawMessage
	timer time.Duration // dernier minuteur demandé (StopTimer = annulé)
}

func newGame(t *testing.T, players ...int) *game {
	g := &game{t: t, clock: time.UnixMilli(1_700_000_000_000)}
	g.eng = &Engine{now: func() time.Time { return g.clock }}
	for _, p := range players {
		g.must(p, fmt.Sprintf(`{"action":"hello","name":"P%d"}`, p))
	}
	return g
}

func (g *game) apply(res wsgame.EngineResult) bool {
	if res.Timer != 0 {
		g.timer = res.Timer
	}
	if res.NewState == nil {
		return false
	}
	g.state = res.NewState
	return true
}

func (g *game) act(p int, payload string) bool {
	return g.apply(g.eng.HandleAction(wsgame.ActionContext{
		PlayerNumber: p, RawPayload: json.RawMessage(payload), CurrentState: g.state,
	}))
}

func (g *game) must(p int, payload string) {
	g.t.Helper()
	if !g.act(p, payload) {
		g.t.Fatalf("action refusée : joueur %d %s (state %s)", p, payload, g.state)
	}
}

func (g *game) refused(p int, payload string) {
	g.t.Helper()
	if g.act(p, payload) {
		g.t.Fatalf("action acceptée à tort : joueur %d %s", p, payload)
	}
}

func (g *game) s() *State { return load(g.state) }

// judge envoie le jugement de `p` (« validate » ou « reject ») sur le tour en cours.
func (g *game) judge(p int, verdict string) bool {
	return g.act(p, fmt.Sprintf(`{"action":%q,"turnId":%d}`, verdict, g.s().TurnID))
}

func (g *game) validate(p int) {
	g.t.Helper()
	if !g.judge(p, "validate") {
		g.t.Fatalf("validation du joueur %d refusée (state %s)", p, g.state)
	}
}

// expire avance l'horloge jusqu'au minuteur armé et le déclenche.
func (g *game) expire() {
	g.t.Helper()
	if g.timer <= 0 {
		g.t.Fatalf("aucun minuteur armé (timer=%v)", g.timer)
	}
	g.clock = g.clock.Add(g.timer)
	g.timer = 0
	if !g.apply(g.eng.OnTimer(g.state)) {
		g.t.Fatal("OnTimer n'a rien changé")
	}
}

func (g *game) leave(p int) {
	g.apply(g.eng.OnPlayerLeave(p, g.state))
}

func TestLobbyAndStart(t *testing.T) {
	g := newGame(t, 1, 2, 3)
	s := g.s()
	if s.Phase != PhaseLobby || s.Host != 1 || len(s.Players) != 3 || s.Question != DefaultQuestion {
		t.Fatalf("salon inattendu : %+v", s)
	}

	g.refused(2, `{"action":"setQuestion","question":"Cite un fruit"}`)
	g.refused(2, `{"action":"start"}`)
	g.must(1, `{"action":"setQuestion","question":"  Cite   un fruit "}`)
	g.must(1, `{"action":"start"}`)

	s = g.s()
	if s.Phase != PhasePlaying || s.Question != "Cite un fruit" || s.Turn != 1 || s.Round != 1 {
		t.Fatalf("manche mal lancée : %+v", s)
	}
	if s.aliveCount() != 3 || s.TurnMs != 5000 {
		t.Fatalf("3 joueurs en lice et 5 s par tour attendus : %+v", s)
	}
	if g.timer != TurnTime+Grace {
		t.Fatalf("minuteur = %v, attendu %v", g.timer, TurnTime+Grace)
	}
}

func TestStartNeedsTwoConnectedPlayers(t *testing.T) {
	g := newGame(t, 1)
	g.refused(1, `{"action":"start"}`)
	g.must(2, `{"action":"hello","name":"P2"}`)
	g.leave(2)
	g.refused(1, `{"action":"start"}`)
}

func TestOthersValidate(t *testing.T) {
	g := newGame(t, 1, 2, 3)
	g.must(1, `{"action":"start"}`)

	if g.judge(1, "validate") {
		t.Fatal("le joueur qui répond ne peut pas valider sa propre réponse")
	}
	g.refused(2, `{"action":"validate","turnId":999}`) // tour révolu
	g.validate(2)

	s := g.s()
	if s.Turn != 2 || s.Count != 1 || *s.Last != (Event{Kind: KindValid, Player: 1, By: 2}) {
		t.Fatalf("après validation : %+v (last %+v)", s, s.Last)
	}
	if g.timer != TurnTime+Grace {
		t.Fatalf("nouveau tour : minuteur %v", g.timer)
	}
}

func TestFirstJudgementWins(t *testing.T) {
	g := newGame(t, 1, 2, 3)
	g.must(1, `{"action":"start"}`)
	turnID := g.s().TurnID
	g.validate(2)
	// Le joueur 3 appuie au même moment sur le même tour : ignoré.
	g.refused(3, fmt.Sprintf(`{"action":"reject","turnId":%d}`, turnID))
	if s := g.s(); s.Turn != 2 || s.aliveCount() != 3 {
		t.Fatalf("le second jugement doit être ignoré : %+v", s)
	}
}

func TestRejectEliminates(t *testing.T) {
	g := newGame(t, 1, 2, 3)
	g.must(1, `{"action":"start"}`)
	if !g.judge(3, "reject") {
		t.Fatal("refus du joueur 3 non pris en compte")
	}
	s := g.s()
	if s.player(1).Alive || s.Turn != 2 || s.Count != 0 {
		t.Fatalf("après refus : %+v", s)
	}
	if s.Out[0] != (Out{Player: 1, Reason: ReasonError, By: 3}) || *s.Last != (Event{Kind: ReasonError, Player: 1, By: 3}) {
		t.Fatalf("élimination : %+v / %+v", s.Out, s.Last)
	}
}

func TestEliminatedPlayersCanStillJudge(t *testing.T) {
	g := newGame(t, 1, 2, 3)
	g.must(1, `{"action":"start"}`)
	g.judge(2, "reject") // 1 éliminé, tour de 2
	g.validate(1)
	if s := g.s(); s.Turn != 3 || s.Count != 1 {
		t.Fatalf("un joueur hors jeu doit pouvoir valider : %+v", s)
	}
}

func TestLateJudgementRefused(t *testing.T) {
	g := newGame(t, 1, 2)
	g.must(1, `{"action":"start"}`)
	g.clock = g.clock.Add(TurnTime + Grace + time.Millisecond)
	if g.judge(2, "validate") {
		t.Fatal("validation hors délai acceptée")
	}
}

func TestTimeoutEliminatesUntilOneLeft(t *testing.T) {
	g := newGame(t, 1, 2, 3)
	g.must(1, `{"action":"start"}`)
	g.validate(3)
	g.expire() // personne ne valide le joueur 2

	s := g.s()
	if s.player(2).Alive || s.Turn != 3 || len(s.Out) != 1 || s.Out[0] != (Out{Player: 2, Reason: ReasonTimeout}) {
		t.Fatalf("après temps écoulé : %+v", s)
	}

	g.validate(1)
	if g.s().Turn != 1 {
		t.Fatalf("le joueur 2 éliminé doit être sauté, tour = %d", g.s().Turn)
	}
	g.expire() // joueur 1 éliminé → 3 gagne

	s = g.s()
	if s.Phase != PhaseFinished || s.Winner != 3 || s.player(3).Score != 1 || s.Count != 2 {
		t.Fatalf("fin de manche : %+v", s)
	}
	if g.timer != wsgame.StopTimer {
		t.Fatalf("le minuteur doit être annulé en fin de manche, %v", g.timer)
	}
}

func TestLateJoinerWaitsNextRoundAndStarterRotates(t *testing.T) {
	g := newGame(t, 1, 2)
	g.must(1, `{"action":"start"}`)
	g.must(3, `{"action":"hello","name":"P3"}`)
	if g.s().player(3).Alive {
		t.Fatal("un arrivant en cours de manche ne doit pas jouer")
	}
	g.must(1, `{"action":"abort"}`)
	if s := g.s(); s.Phase != PhaseLobby || s.aliveCount() != 0 || g.timer != wsgame.StopTimer {
		t.Fatalf("abandon : %+v", s)
	}

	g.must(1, `{"action":"start"}`)
	s := g.s()
	if s.aliveCount() != 3 || s.Round != 2 || s.Turn != 2 || s.Last != nil {
		t.Fatalf("manche 2 : 3 joueurs, le joueur 2 commence : %+v", s)
	}
}

func TestHostFallback(t *testing.T) {
	g := newGame(t, 1, 2, 3)
	g.refused(2, `{"action":"start"}`)
	g.leave(1)
	g.must(2, `{"action":"start"}`)
	if g.s().aliveCount() != 2 {
		t.Fatalf("seuls les joueurs connectés jouent : %+v", g.s())
	}
}

func TestHostIsRoomCreator(t *testing.T) {
	g := newGame(t, 2, 3, 1) // le créateur (joueur 1) entre son prénom en dernier
	if s := g.s(); s.Host != 1 || s.Players[0].Number != 1 {
		t.Fatalf("hôte = %d, joueurs %+v", s.Host, s.Players)
	}
}

func TestHelloRestartsStaleTurn(t *testing.T) {
	g := newGame(t, 1, 2)
	g.must(1, `{"action":"start"}`)
	turnID := g.s().TurnID

	// Reconnexion normale en cours de tour : même échéance, minuteur réarmé.
	g.clock = g.clock.Add(time.Second)
	g.must(2, `{"action":"hello","name":"P2"}`)
	if g.s().TurnID != turnID || g.timer != TurnTime-time.Second+Grace {
		t.Fatalf("reconnexion : turnId %d→%d, timer %v", turnID, g.s().TurnID, g.timer)
	}

	// Serveur redémarré longtemps après l'échéance : le tour est relancé.
	g.clock = g.clock.Add(time.Minute)
	g.must(2, `{"action":"hello","name":"P2"}`)
	s := g.s()
	if s.TurnID == turnID || s.Turn != 1 || s.aliveCount() != 2 || g.timer != TurnTime+Grace {
		t.Fatalf("tour périmé non relancé : %+v (timer %v)", s, g.timer)
	}
}

func TestTimerFiringEarlyRearms(t *testing.T) {
	g := newGame(t, 1, 2)
	g.must(1, `{"action":"start"}`)
	res := g.eng.OnTimer(g.state)
	if res.NewState != nil || res.Timer != TurnTime+Grace {
		t.Fatalf("un minuteur en avance doit juste être réarmé : %+v", res)
	}
}

func TestNamesAreCleaned(t *testing.T) {
	g := newGame(t)
	g.must(1, `{"action":"hello","name":"   "}`)
	g.must(2, `{"action":"hello","name":"Un prénom beaucoup trop long pour l'écran"}`)
	s := g.s()
	if s.player(1).Name != "Joueur 1" || s.player(2).Name != "Un prénom beaucoup t" {
		t.Fatalf("noms : %q %q", s.player(1).Name, s.player(2).Name)
	}
}
