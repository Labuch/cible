// Serveur de la Cible : un processus à lui, déployé par le dépôt cible
// (voir repos/cible/README.md).
package main

import (
	"log"

	"github.com/joho/godotenv"

	"cible/internal/cible"
	"github.com/Labuch/wsgame"
)

func main() {
	_ = godotenv.Load()
	wsgame.RegisterEngine(cible.GameMode, cible.NewEngine())
	if err := wsgame.Serve("cible", nil); err != nil {
		log.Fatal(err)
	}
}
