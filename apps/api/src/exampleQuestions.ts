import { parseQuestions, type Language } from '@study-planner/shared';

/** Questions for the example plan, in the same plain text format people paste. Keyed by topic position. */
const TEXT: Record<Language, Record<number, string>> = {
  en: {
    0: `
Q: If f(x) = 2x + 3, what is f(4)?
A) 8
B) 11
C) 14
D) 24
ANSWER: B
WHY: Replace x with 4: 2 · 4 + 3 = 11.
Q: What shape is the graph of a quadratic function?
A) A straight line
B) A circle
C) A parabola
D) A hyperbola
ANSWER: C
WHY: Functions of the form ax² + bx + c, with a ≠ 0, draw parabolas.
Q: Where does f(x) = x² − 9 cross the x-axis?
A) Only at x = 3
B) At x = −3 and x = 3
C) At x = −9 and x = 9
D) Nowhere
ANSWER: B
WHY: x² − 9 = 0 gives x² = 9, so x is 3 or −3.`,
    3: `
Q: What is the role of producers in a food chain?
A) They break down dead matter
B) They make organic matter from inorganic matter
C) They eat herbivores
D) They recycle minerals into the soil
ANSWER: B
WHY: Plants and algae, for example, build organic matter through photosynthesis.
Q: Why do food chains usually have few levels?
A) Predators avoid each other
B) Energy is lost at each level, mostly as heat
C) Matter disappears at each level
D) Producers are always rare
ANSWER: B
WHY: Only a small part of the energy passes to the next level, so little is left for the top.
Q: Bees feed on flowers and pollinate them. What is this relationship called?
A) Parasitism
B) Competition
C) Predation
D) Mutualism
ANSWER: D
WHY: Both species benefit: the bee gets food and the plant reproduces.
Q: Which process removes carbon dioxide from the atmosphere?
A) Photosynthesis
B) Cellular respiration
C) Combustion
D) Decomposition
ANSWER: A
WHY: Photosynthesis takes in carbon dioxide. The other three release it.
Q: What happens in the biomagnification of mercury?
A) It is diluted along the food chain
B) It affects only producers
C) It becomes more concentrated at higher levels of the food chain
D) It is destroyed by decomposers
ANSWER: C
WHY: Organisms barely eliminate it, so predators accumulate what their prey absorbed.`,
  },
  pt: {
    0: `
P: Se f(x) = 2x + 3, quanto vale f(4)?
A) 8
B) 11
C) 14
D) 24
RESPOSTA: B
PORQUE: Troque x por 4: 2 · 4 + 3 = 11.
P: Qual é a forma do gráfico de uma função quadrática?
A) Uma reta
B) Uma circunferência
C) Uma parábola
D) Uma hipérbole
RESPOSTA: C
PORQUE: Funções do tipo ax² + bx + c, com a ≠ 0, formam parábolas.
P: Onde f(x) = x² − 9 corta o eixo x?
A) Só em x = 3
B) Em x = −3 e x = 3
C) Em x = −9 e x = 9
D) Em nenhum ponto
RESPOSTA: B
PORQUE: x² − 9 = 0 resulta em x² = 9, então x é 3 ou −3.`,
    3: `
P: Qual é o papel dos produtores em uma cadeia alimentar?
A) Decompor matéria morta
B) Produzir matéria orgânica a partir de matéria inorgânica
C) Comer herbívoros
D) Devolver minerais ao solo
RESPOSTA: B
PORQUE: Plantas e algas, por exemplo, produzem matéria orgânica pela fotossíntese.
P: Por que as cadeias alimentares costumam ter poucos níveis?
A) Os predadores evitam uns aos outros
B) Parte da energia se perde em cada nível, principalmente como calor
C) A matéria desaparece em cada nível
D) Os produtores são sempre raros
RESPOSTA: B
PORQUE: Só uma pequena parte da energia passa para o nível seguinte, e sobra pouco para o topo.
P: As abelhas se alimentam das flores e as polinizam. Como se chama essa relação?
A) Parasitismo
B) Competição
C) Predação
D) Mutualismo
RESPOSTA: D
PORQUE: As duas espécies se beneficiam: a abelha se alimenta e a planta se reproduz.
P: Qual processo retira gás carbônico da atmosfera?
A) Fotossíntese
B) Respiração celular
C) Combustão
D) Decomposição
RESPOSTA: A
PORQUE: A fotossíntese absorve gás carbônico. Os outros três processos liberam.
P: O que acontece na biomagnificação do mercúrio?
A) Ele se dilui ao longo da cadeia alimentar
B) Ele afeta só os produtores
C) Ele fica mais concentrado nos níveis mais altos da cadeia alimentar
D) Ele é destruído pelos decompositores
RESPOSTA: C
PORQUE: Os organismos quase não eliminam o mercúrio, e os predadores acumulam o que as presas absorveram.`,
  },
};

export const exampleQuestions = (language: Language) =>
  Object.entries(TEXT[language]).map(([topic, text]) => ({
    topic: Number(topic),
    questions: parseQuestions(text).questions,
  }));
