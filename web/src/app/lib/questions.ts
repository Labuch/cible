// La première est aussi la question par défaut de l'engine (DefaultQuestion).
export const QUESTIONS = [
  "Cite une capitale européenne",
  "Cite un pays d'Afrique",
  "Cite un pays d'Asie",
  "Cite un département français",
  "Cite une ville française",
  "Cite un fleuve ou une rivière de France",
  "Cite un fruit",
  "Cite un légume",
  "Cite un fromage",
  "Cite un dessert",
  "Cite un animal marin",
  "Cite un oiseau",
  "Cite une race de chien",
  "Cite un instrument de musique",
  "Cite un sport olympique",
  "Cite un métier",
  "Cite une marque de voiture",
  "Cite un personnage de Disney",
  "Cite un super-héros",
  "Cite un peintre célèbre",
  "Cite un jeu de société",
  "Cite une langue parlée dans le monde",
  "Cite un élément chimique",
  "Cite un moyen de transport",
  "Cite un vêtement",
  "Cite un mot qui commence par « ch »",
];

export function randomQuestion(current: string): string {
  const pool = QUESTIONS.filter((q) => q !== current);
  return pool[Math.floor(Math.random() * pool.length)];
}
