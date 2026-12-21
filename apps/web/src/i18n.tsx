import type { ErrorCode, IsoDate, Language } from '@study-planner/shared';
import { createContext, use, useEffect, useMemo, useState, type ReactNode } from 'react';
import { ApiError } from './api.ts';

const asDate = (date: IsoDate) => new Date(`${date}T00:00:00Z`);
const formatter = (locale: string, options: Intl.DateTimeFormatOptions) => {
  const format = new Intl.DateTimeFormat(locale, { ...options, timeZone: 'UTC' });
  return (date: IsoDate) => format.format(asDate(date));
};

const minutes = (total: number) => {
  const hours = Math.floor(total / 60);
  const rest = total % 60;
  return [hours && `${hours}h`, rest && `${rest}min`].filter(Boolean).join(' ') || '0min';
};

const plural = (count: number, one: string, many: string) => `${count} ${count === 1 ? one : many}`;

function english() {
  const date = formatter('en', { weekday: 'short', day: 'numeric', month: 'short' });
  const shortDate = formatter('en', { day: 'numeric', month: 'short' });
  return {
    locale: 'en',
    date,
    shortDate,
    month: formatter('en', { month: 'short' }),
    longMonth: formatter('en', { month: 'long' }),
    longWeekday: formatter('en', { weekday: 'long' }),
    minutes,
    weekdays: ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'],

    errors: {
      already_settled: 'This session is already settled.',
      email_taken: 'This email already has an account. Sign in instead.',
      exam_not_future: 'The exam date must be in the future.',
      exam_too_far: 'The exam date must be within two years.',
      forbidden: 'Request refused.',
      invalid_email: 'Enter a valid email.',
      invalid_request: 'Something in the form is not valid.',
      invalid_study_time: 'Use 0 for a day off, or 20 minutes to 12 hours.',
      network: 'Could not reach the server. Check your connection.',
      no_questions: 'No questions found.',
      no_study_day: 'Choose at least one study day.',
      no_topics: 'Add at least one topic.',
      not_found: 'Not found.',
      rating_required: 'Rate how well you remembered it.',
      session_gone: 'This session is no longer in the plan.',
      sign_in_required: 'Sign in to continue.',
      too_many_attempts: 'Too many attempts. Try again in a few minutes.',
      too_many_plans: 'You can have up to 50 plans. Delete one to add another.',
      too_many_questions: 'A topic can have up to 200 questions.',
      unknown: 'Something went wrong. Try again.',
      weak_password: 'Use at least 10 characters.',
      wrong_credentials: 'Wrong email or password.',
    } satisfies Record<ErrorCode | 'network', string>,

    // Header and pages
    language: 'Language',
    account: 'Account',
    signIn: 'Sign in',
    signOut: 'Sign out',
    createAccount: 'Create account',
    saveYourPlans: 'Save your plans',
    pageNotFound: 'Page not found.',
    seeYourPlans: 'See your plans',

    // Account
    keepYourPlans: 'Keep your plans',
    welcomeBack: 'Welcome back',
    guestSaved: 'The plans you made as a guest will be saved to your account.',
    guestMoved: 'The plans you made as a guest will move to your account.',
    email: 'Email',
    password: 'Password',
    passwordHint: 'At least 10 characters. A few random words work well.',
    haveAccount: 'Already have an account?',
    newHere: 'New here?',
    createAnAccount: 'Create an account',

    // Home
    yourPlans: 'Your plans',
    newPlan: 'New plan',
    daysUntil: (exam: IsoDate) => `days until ${date(exam)}`,
    studiedOf: (done: number, total: number) => `${minutes(done)} of ${minutes(total)} studied`,
    progressOf: (name: string) => `${name} progress`,
    openExample: 'Open an example',
    headline: 'The calendar that forgives a missed day',
    pitch: 'Tell it when the exam is and what you need to learn. It plans every day until then, and replans when you don’t follow it.',
    planMyExam: 'Plan my exam',
    rhythmTitle: 'You forget on a curve, so it reviews on one',
    rhythmText:
      'A finished topic comes back the next day, then after longer and longer gaps. Each review can be a short quiz, and your score decides when the topic returns. Reviews never take more than half a day while there is something new to learn.',
    studyStep: 'Study',
    dayZero: 'Day 0',
    afterDays: (days: number) => `+${plural(days, 'day', 'days')}`,
    closingTitle: 'When is your exam?',
    closingText: 'No account needed to start. Create one later to keep your plans.',
    builtBy: 'Designed and built by Lucas Diniz.',
    readCode: 'Read the code on GitHub',

    // Demo
    examDayLeft: (left: number) => `Exam day, with ${minutes(left)} left unstudied.`,
    examDayCovered: 'Exam day, and everything is covered.',
    trySkipping: 'Try skipping today. Watch the wall.',
    noLongerFits: (left: number) => `${minutes(left)} no longer fits before the exam. Even a good plan has limits.`,
    allStudied: 'Every topic is studied. Only reviews from here.',
    skippedSummary: (skipped: number, finish: IsoDate, before: IsoDate) =>
      `${plural(skipped, 'day', 'days')} skipped. New topics now end ${shortDate(finish)}${finish === before ? ', same as before' : `, not ${shortDate(before)}`}.`,
    breathe: 'Exam day. Breathe.',
    startOver: 'Start over',
    nothingToday: 'Nothing today.',
    skipIt: 'Skip it',
    studied: 'Studied',
    nextDay: 'Next day',
    exampleWall: 'Example schedule until the exam',
    exam: 'Exam',
    skipped: 'skipped',
    noStudy: 'No study',

    // Schedules
    study: 'Study',
    review: 'Review',
    done: 'Done',
    missed: 'Missed',
    planned: 'Planned',
    today: 'Today',
    untitled: 'Untitled',
    sessionLine: (name: string, kind: 'study' | 'review', length: number, status?: string) =>
      `${name}, ${kind === 'review' ? 'review' : 'study'}, ${minutes(length)}${status === 'missed' ? ', missed' : status === 'done' ? ', done' : ''}`,

    // New plan
    fillExample: 'Fill with an example',
    examName: 'Exam',
    examDate: 'Exam date',
    topics: 'Topics',
    subject: 'Subject',
    topic: 'Topic',
    difficulty: 'Difficulty',
    difficulties: ['Easy', 'Medium', 'Hard'],
    minutesLabel: 'Minutes',
    remove: 'Remove',
    removeTopic: (name: string) => `Remove ${name || 'topic'}`,
    addTopic: 'Add topic',
    previewLabel: 'Preview of your schedule',
    nameATopic: 'Name a topic to see your schedule take shape.',
    wontFit: (left: number) => `${minutes(left)} won't fit before the exam. Add study time or move the date.`,
    everythingFits: 'Everything fits before the exam.',
    creating: 'Creating…',
    createPlan: 'Create plan',
    studyTime: 'Study time per weekday',
    off: 'Off',
    dayOff: 'Day off',
    weekdayTime: (day: string) => `${day} study time`,

    // Plan
    signInToSee: 'to see this plan.',
    loadingPlan: 'Loading your plan…',
    daysUntilExam: (days: number, name: string) => `${plural(days, 'day', 'days')} until ${name}`,
    overallProgress: 'Overall progress',
    missedReplanned: (count: number) => `${plural(count, 'missed session', 'missed sessions')}, replanned`,
    scheduleLabel: 'Your schedule. Press a day to see its sessions.',
    shortfall: (left: number) => `${minutes(left)} of study won't fit before the exam. Raise your study time to cover everything.`,
    previousDay: 'Previous day',
    nextDayLabel: 'Next day',
    enjoyBreak: 'Nothing scheduled. Enjoy the break.',
    recall: ['Forgot', 'Hard', 'Good', 'Easy'],
    markDone: 'Mark done',
    howWell: 'How well did you remember it?',
    howWellTopic: (name: string) => `How well did you remember ${name}?`,
    orRateIt: 'Or rate it yourself:',
    weeklyTotal: (total: number) => `${minutes(total)} a week. Drag a day and the plan rebuilds.`,
    minutesOf: (done: number, total: number) => `${minutes(done)} of ${minutes(total)}`,
    fullSchedule: 'Full schedule as a table',
    dateColumn: 'Date',
    typeColumn: 'Type',
    timeColumn: 'Time',
    statusColumn: 'Status',
    planSettings: 'Plan settings',
    saveChanges: 'Save changes',
    deletePlan: 'Delete plan',
    confirmDelete: (name: string) => `Delete "${name}" and its history?`,

    // Quizzes
    takeQuiz: 'Take the quiz',
    practice: 'Practice',
    questions: 'Questions',
    questionCount: (count: number) => plural(count, 'question', 'questions'),
    quizTitle: (name: string) => `Quiz: ${name}`,
    questionOf: (index: number, total: number) => `Question ${index} of ${total}`,
    checkAnswers: 'Check answers',
    answerAll: (left: number) => `${plural(left, 'question', 'questions')} left to answer.`,
    score: (correct: number, total: number) => `${correct} of ${total} right`,
    ratedAs: (label: string) => `Counted as “${label.toLowerCase()}”.`,
    nextReviewOn: (next: IsoDate) => `The next review is on ${date(next)}.`,
    noMoreReviews: 'No more reviews before the exam.',
    practiceOnly: 'Practice only: your plan did not change.',
    correctAnswer: 'Correct answer',
    yourAnswer: 'Your answer',
    tryAgain: 'Try again',
    close: 'Close',
    loadingQuiz: 'Drawing questions…',
    noQuestionsYet: 'No questions yet. Add some below, and reviews of this topic become quizzes.',
    deleteQuestion: 'Delete question',
    addQuestions: 'Add questions',
    pasteHint:
      'Paste questions written by you, Gemini Notebook or any AI assistant. Each one needs a question, lettered options and the answer:',
    pasteLabel: 'Questions to add',
    found: (count: number, skipped: number) =>
      `${plural(count, 'question', 'questions')} found${skipped ? `, ${skipped} incomplete skipped` : ''}.`,
    tooManyAtOnce: 'Add up to 50 questions at a time.',
    addFound: (count: number) => `Add ${plural(count, 'question', 'questions')}`,
    promptTitle: 'Make questions from your notes',
    promptText:
      'Open your sources in Gemini Notebook, or any AI assistant, and send this prompt. Then paste the answer here.',
    copyPrompt: 'Copy prompt',
    copied: 'Copied',
    aiPrompt: (topic: string, subject: string) =>
      `Write 10 multiple-choice questions about "${topic}" (${subject}), using only my sources. Give each question 4 options with exactly one correct. Use exactly this format, with no other text:

Q: the question
A) option
B) option
C) option
D) option
ANSWER: the correct letter
WHY: one sentence explaining the answer`,
    formatExample: `Q: What do producers do?
A) Make their own food
B) Eat other organisms
ANSWER: A
WHY: They use light to build organic matter.`,
  };
}

export type Messages = ReturnType<typeof english>;

function portuguese(): Messages {
  // Drop the abbreviation dots, as in "ter, 22 de dez", so dates can end a sentence.
  const dotted = formatter('pt-BR', { weekday: 'short', day: 'numeric', month: 'short' });
  const date = (value: IsoDate) => dotted(value).replaceAll('.', '');
  const month = formatter('pt-BR', { month: 'short' });
  const shortDate = (value: IsoDate) => `${Number(value.slice(8))} ${month(value).replace('.', '')}`;
  return {
    locale: 'pt-BR',
    date,
    shortDate,
    month: (value) => month(value).replace('.', ''),
    longMonth: formatter('pt-BR', { month: 'long' }),
    longWeekday: formatter('pt-BR', { weekday: 'long' }),
    minutes,
    weekdays: ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'],

    errors: {
      already_settled: 'Esta sessão já foi registrada.',
      email_taken: 'Este e-mail já tem uma conta. Entre com ele.',
      exam_not_future: 'A data da prova precisa ser no futuro.',
      exam_too_far: 'A data da prova precisa estar nos próximos dois anos.',
      forbidden: 'Pedido recusado.',
      invalid_email: 'Digite um e-mail válido.',
      invalid_request: 'Algo no formulário não é válido.',
      invalid_study_time: 'Use 0 para folga, ou de 20 minutos a 12 horas.',
      network: 'Não foi possível falar com o servidor. Confira sua conexão.',
      no_questions: 'Nenhuma pergunta encontrada.',
      no_study_day: 'Escolha pelo menos um dia de estudo.',
      no_topics: 'Adicione pelo menos um tópico.',
      not_found: 'Não encontrado.',
      rating_required: 'Diga o quanto você lembrou.',
      session_gone: 'Esta sessão não está mais no plano.',
      sign_in_required: 'Entre para continuar.',
      too_many_attempts: 'Tentativas demais. Tente de novo em alguns minutos.',
      too_many_plans: 'Você pode ter até 50 planos. Apague um para criar outro.',
      too_many_questions: 'Um tópico pode ter até 200 perguntas.',
      unknown: 'Algo deu errado. Tente de novo.',
      weak_password: 'Use pelo menos 10 caracteres.',
      wrong_credentials: 'E-mail ou senha incorretos.',
    },

    language: 'Idioma',
    account: 'Conta',
    signIn: 'Entrar',
    signOut: 'Sair',
    createAccount: 'Criar conta',
    saveYourPlans: 'Salvar seus planos',
    pageNotFound: 'Página não encontrada.',
    seeYourPlans: 'Ver seus planos',

    keepYourPlans: 'Guarde seus planos',
    welcomeBack: 'Que bom te ver de novo',
    guestSaved: 'Os planos que você fez como visitante serão salvos na sua conta.',
    guestMoved: 'Os planos que você fez como visitante vão para a sua conta.',
    email: 'E-mail',
    password: 'Senha',
    passwordHint: 'Pelo menos 10 caracteres. Algumas palavras aleatórias funcionam bem.',
    haveAccount: 'Já tem uma conta?',
    newHere: 'Primeira vez aqui?',
    createAnAccount: 'Crie uma conta',

    yourPlans: 'Seus planos',
    newPlan: 'Novo plano',
    daysUntil: (exam) => `dias até ${date(exam)}`,
    studiedOf: (done, total) => `${minutes(done)} de ${minutes(total)} estudados`,
    progressOf: (name) => `Progresso de ${name}`,
    openExample: 'Abrir um exemplo',
    headline: 'O calendário que perdoa um dia perdido',
    pitch: 'Diga quando é a prova e o que você precisa aprender. Ele planeja cada dia até lá, e refaz o plano quando você não segue.',
    planMyExam: 'Planejar minha prova',
    rhythmTitle: 'Você esquece numa curva, então ele revisa numa curva',
    rhythmText:
      'Um tópico terminado volta no dia seguinte, depois em intervalos cada vez maiores. Cada revisão pode ser um quiz curto, e sua nota decide quando o tópico volta. Enquanto houver matéria nova, as revisões nunca ocupam mais da metade do dia.',
    studyStep: 'Estudo',
    dayZero: 'Dia 0',
    afterDays: (days) => `+${plural(days, 'dia', 'dias')}`,
    closingTitle: 'Quando é a sua prova?',
    closingText: 'Não precisa de conta para começar. Crie uma depois para guardar seus planos.',
    builtBy: 'Projetado e desenvolvido por Lucas Diniz.',
    readCode: 'Veja o código no GitHub',

    examDayLeft: (left) => `Dia da prova, com ${minutes(left)} sem estudar.`,
    examDayCovered: 'Dia da prova, e tudo foi estudado.',
    trySkipping: 'Tente pular hoje. Olhe o calendário.',
    noLongerFits: (left) => `${minutes(left)} não cabem mais antes da prova. Até um bom plano tem limites.`,
    allStudied: 'Todos os tópicos foram estudados. Daqui em diante, só revisões.',
    skippedSummary: (skipped, finish, before) =>
      `${plural(skipped, 'dia pulado', 'dias pulados')}. A matéria nova agora termina em ${shortDate(finish)}${finish === before ? ', como antes' : `, e não em ${shortDate(before)}`}.`,
    breathe: 'Dia da prova. Respire.',
    startOver: 'Recomeçar',
    nothingToday: 'Nada hoje.',
    skipIt: 'Pular',
    studied: 'Estudei',
    nextDay: 'Próximo dia',
    exampleWall: 'Cronograma de exemplo até a prova',
    exam: 'Prova',
    skipped: 'pulado',
    noStudy: 'Sem estudo',

    study: 'Estudo',
    review: 'Revisão',
    done: 'Feito',
    missed: 'Perdido',
    planned: 'Planejado',
    today: 'Hoje',
    untitled: 'Sem nome',
    sessionLine: (name, kind, length, status) =>
      `${name}, ${kind === 'review' ? 'revisão' : 'estudo'}, ${minutes(length)}${status === 'missed' ? ', perdido' : status === 'done' ? ', feito' : ''}`,

    fillExample: 'Preencher com um exemplo',
    examName: 'Prova',
    examDate: 'Data da prova',
    topics: 'Tópicos',
    subject: 'Matéria',
    topic: 'Tópico',
    difficulty: 'Dificuldade',
    difficulties: ['Fácil', 'Média', 'Difícil'],
    minutesLabel: 'Minutos',
    remove: 'Remover',
    removeTopic: (name) => `Remover ${name || 'tópico'}`,
    addTopic: 'Adicionar tópico',
    previewLabel: 'Prévia do seu cronograma',
    nameATopic: 'Dê nome a um tópico para ver o cronograma tomar forma.',
    wontFit: (left) => `${minutes(left)} não cabem antes da prova. Aumente o tempo de estudo ou mude a data.`,
    everythingFits: 'Tudo cabe antes da prova.',
    creating: 'Criando…',
    createPlan: 'Criar plano',
    studyTime: 'Tempo de estudo por dia',
    off: 'Folga',
    dayOff: 'Folga',
    weekdayTime: (day) => `Tempo de estudo de ${day}`,

    signInToSee: 'para ver este plano.',
    loadingPlan: 'Carregando seu plano…',
    daysUntilExam: (days, name) => `${plural(days, 'dia', 'dias')} até ${name}`,
    overallProgress: 'Progresso geral',
    missedReplanned: (count) => `${plural(count, 'sessão perdida', 'sessões perdidas')}, replanejado`,
    scheduleLabel: 'Seu cronograma. Escolha um dia para ver as sessões.',
    shortfall: (left) => `${minutes(left)} de estudo não cabem antes da prova. Aumente seu tempo de estudo para cobrir tudo.`,
    previousDay: 'Dia anterior',
    nextDayLabel: 'Próximo dia',
    enjoyBreak: 'Nada marcado. Aproveite a folga.',
    recall: ['Esqueci', 'Difícil', 'Bom', 'Fácil'],
    markDone: 'Marcar como feito',
    howWell: 'O quanto você lembrou?',
    howWellTopic: (name) => `O quanto você lembrou de ${name}?`,
    orRateIt: 'Ou avalie você mesmo:',
    weeklyTotal: (total) => `${minutes(total)} por semana. Arraste um dia e o plano se refaz.`,
    minutesOf: (done, total) => `${minutes(done)} de ${minutes(total)}`,
    fullSchedule: 'Cronograma completo em tabela',
    dateColumn: 'Data',
    typeColumn: 'Tipo',
    timeColumn: 'Tempo',
    statusColumn: 'Situação',
    planSettings: 'Configurações do plano',
    saveChanges: 'Salvar alterações',
    deletePlan: 'Apagar plano',
    confirmDelete: (name) => `Apagar "${name}" e seu histórico?`,

    takeQuiz: 'Fazer o quiz',
    practice: 'Praticar',
    questions: 'Perguntas',
    questionCount: (count) => plural(count, 'pergunta', 'perguntas'),
    quizTitle: (name) => `Quiz: ${name}`,
    questionOf: (index, total) => `Pergunta ${index} de ${total}`,
    checkAnswers: 'Ver resultado',
    answerAll: (left) => `Falta responder ${plural(left, 'pergunta', 'perguntas')}.`,
    score: (correct, total) => `Acertou ${correct} de ${total}`,
    ratedAs: (label) => `Contou como “${label.toLowerCase()}”.`,
    nextReviewOn: (next) => `A próxima revisão é ${date(next)}.`,
    noMoreReviews: 'Não há mais revisões antes da prova.',
    practiceOnly: 'Só prática: seu plano não mudou.',
    correctAnswer: 'Resposta certa',
    yourAnswer: 'Sua resposta',
    tryAgain: 'Tentar de novo',
    close: 'Fechar',
    loadingQuiz: 'Sorteando perguntas…',
    noQuestionsYet: 'Ainda não há perguntas. Adicione algumas abaixo, e as revisões deste tópico viram quizzes.',
    deleteQuestion: 'Apagar pergunta',
    addQuestions: 'Adicionar perguntas',
    pasteHint:
      'Cole perguntas escritas por você, pelo Gemini Notebook ou por qualquer assistente de IA. Cada uma precisa da pergunta, das alternativas com letras e da resposta:',
    pasteLabel: 'Perguntas para adicionar',
    found: (count, skipped) =>
      `${plural(count, 'pergunta encontrada', 'perguntas encontradas')}${skipped ? `, ${plural(skipped, 'incompleta ignorada', 'incompletas ignoradas')}` : ''}.`,
    tooManyAtOnce: 'Adicione até 50 perguntas por vez.',
    addFound: (count) => `Adicionar ${plural(count, 'pergunta', 'perguntas')}`,
    promptTitle: 'Crie perguntas a partir das suas anotações',
    promptText:
      'Abra suas fontes no Gemini Notebook, ou em qualquer assistente de IA, e envie este pedido. Depois cole a resposta aqui.',
    copyPrompt: 'Copiar pedido',
    copied: 'Copiado',
    aiPrompt: (topic, subject) =>
      `Escreva 10 perguntas de múltipla escolha sobre "${topic}" (${subject}), usando só as minhas fontes. Dê 4 alternativas a cada pergunta, com exatamente uma correta. Use exatamente este formato, sem nenhum outro texto:

P: a pergunta
A) alternativa
B) alternativa
C) alternativa
D) alternativa
RESPOSTA: a letra correta
PORQUE: uma frase explicando a resposta`,
    formatExample: `P: O que fazem os produtores?
A) Produzem o próprio alimento
B) Comem outros organismos
RESPOSTA: A
PORQUE: Usam a luz para produzir matéria orgânica.`,
  };
}

const MESSAGES: Record<Language, () => Messages> = { en: english, pt: portuguese };
const STORAGE_KEY = 'language';

function initialLanguage(): Language {
  const saved = localStorage.getItem(STORAGE_KEY);
  if (saved === 'en' || saved === 'pt') return saved;
  return navigator.languages.find((tag) => /^(en|pt)\b/i.test(tag))?.slice(0, 2).toLowerCase() === 'pt' ? 'pt' : 'en';
}

interface I18n {
  language: Language;
  setLanguage: (language: Language) => void;
  t: Messages;
}

const I18nContext = createContext<I18n | null>(null);

export function I18nProvider({ children }: { children: ReactNode }) {
  const [language, setLanguageState] = useState(initialLanguage);
  const t = useMemo(() => MESSAGES[language](), [language]);

  useEffect(() => {
    document.documentElement.lang = t.locale;
  }, [t]);

  const value = useMemo(
    () => ({
      language,
      t,
      setLanguage: (next: Language) => {
        localStorage.setItem(STORAGE_KEY, next);
        setLanguageState(next);
      },
    }),
    [language, t],
  );
  return <I18nContext value={value}>{children}</I18nContext>;
}

export function useI18n(): I18n {
  const value = use(I18nContext);
  if (!value) throw new Error('useI18n needs an I18nProvider');
  return value;
}

/** Puts an error in the reader's language. The API sends codes, never sentences. */
export function errorText(t: Messages, error: Error): string {
  const code = error instanceof ApiError ? error.code : 'unknown';
  return t.errors[code as keyof Messages['errors']] ?? t.errors.unknown;
}
