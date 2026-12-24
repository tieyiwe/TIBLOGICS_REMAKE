import type { Messages } from "./types";

// "Come back" emails to learners who started a track and went quiet
// (lib/learn/nudges). Three steps, each gentler than the last. ARFA runs in
// English and French. Server only: prefix "learn.nudge." is in SERVER_ONLY.
const messages: Messages = {
  en: {
    "learn.nudge.1.subject": "Your {track} track is waiting for you",
    "learn.nudge.1.title": "Pick up where you left off, {name}",
    "learn.nudge.1.body": "You're {percent}% through {track}: {done} of {total} lessons done. That's real progress, and it's all saved.",
    "learn.nudge.2.subject": "We kept your place in {track}",
    "learn.nudge.2.title": "Your next lesson is ready, {name}",
    "learn.nudge.2.body": "Life gets busy. Your progress in {track} is right where you left it: {done} of {total} lessons done. One short lesson today is enough to get your momentum back.",
    "learn.nudge.3.subject": "Still here when you're ready: {track}",
    "learn.nudge.3.title": "No pressure, {name}",
    "learn.nudge.3.body": "This is our last reminder about {track}. You've already done {done} of {total} lessons, and your certificate is within reach. Whenever the time is right, your place is saved.",
    "learn.nudge.next": "Next up: {lesson}",
    "learn.nudge.left": "About {time} of learning left.",
    "learn.nudge.cta": "Continue {track}",
    "learn.nudge.why": "You're getting this because you started a track on ARFA and haven't been back for a while. We stop as soon as you return.",
    "learn.nudge.stop": "Stop these emails",
  },
  fr: {
    "learn.nudge.1.subject": "Votre parcours {track} vous attend",
    "learn.nudge.1.title": "Reprenez là où vous vous êtes arrêté, {name}",
    "learn.nudge.1.body": "Vous avez fait {percent} % de {track} : {done} leçons sur {total}. C'est un vrai progrès, et tout est enregistré.",
    "learn.nudge.2.subject": "Nous avons gardé votre place dans {track}",
    "learn.nudge.2.title": "Votre prochaine leçon est prête, {name}",
    "learn.nudge.2.body": "On a tous des semaines chargées. Votre progression dans {track} est là où vous l'avez laissée : {done} leçons sur {total}. Une courte leçon aujourd'hui suffit pour retrouver votre élan.",
    "learn.nudge.3.subject": "Toujours là quand vous serez prêt : {track}",
    "learn.nudge.3.title": "Sans pression, {name}",
    "learn.nudge.3.body": "C'est notre dernier rappel pour {track}. Vous avez déjà fait {done} leçons sur {total}, et votre certificat est à portée de main. Quand le moment sera venu, votre place vous attend.",
    "learn.nudge.next": "Prochaine leçon : {lesson}",
    "learn.nudge.left": "Il vous reste environ {time} d'apprentissage.",
    "learn.nudge.cta": "Continuer {track}",
    "learn.nudge.why": "Vous recevez ce message parce que vous avez commencé un parcours sur ARFA et n'êtes pas revenu depuis un moment. Nous arrêtons dès votre retour.",
    "learn.nudge.stop": "Ne plus recevoir ces e-mails",
  },
  sw: {},
};

export default messages;
