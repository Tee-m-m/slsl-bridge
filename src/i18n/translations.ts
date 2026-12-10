import type { CounterType, ReplyIconKey, TrilingualText, UILanguage } from '../agents/prompts';

export const COUNTER_LABELS: Record<CounterType, TrilingualText> = {
  Hospital: {
    english: 'Hospital Counter',
    sinhala: 'රෝහල් කවුළුව',
    tamil: 'மருத்துவமனை முகப்பு',
  },
  Police: {
    english: 'Police Desk',
    sinhala: 'පොලිස් ස්ථානය',
    tamil: 'காவல் நிலையம்',
  },
  Bank: {
    english: 'Bank Counter',
    sinhala: 'බැංකු කවුළුව',
    tamil: 'வங்கி முகப்பு',
  },
  Government: {
    english: 'Government Office',
    sinhala: 'රාජ්‍ය කාර්යාලය',
    tamil: 'அரசு அலுவலகம்',
  },
};

export const REPLY_ICON_LABELS: Record<ReplyIconKey, TrilingualText> = {
  wait: { english: 'Wait', sinhala: 'රැඳී සිටින්න', tamil: 'காத்திருக்கவும்' },
  sit: { english: 'Sit down', sinhala: 'වාඩි වන්න', tamil: 'உட்காரவும்' },
  sign_here: { english: 'Sign here', sinhala: 'මෙහි අත්සන් කරන්න', tamil: 'இங்கே கையொப்பம்' },
  pay: { english: 'Pay / Fee', sinhala: 'ගෙවන්න', tamil: 'செலுத்தவும்' },
  doctor: { english: 'Doctor', sinhala: 'වෛද්‍යවරයා', tamil: 'மருத்துவர்' },
  police: { english: 'Officer', sinhala: 'නිලධාරියා', tamil: 'அதிகாரி' },
  documents: { english: 'Documents / ID', sinhala: 'ලියකියවිලි / හැඳුනුම්පත', tamil: 'ஆவணங்கள் / அட்டை' },
  water: { english: 'Water', sinhala: 'වතුර', tamil: 'தண்ணீர்' },
  yes: { english: 'Yes', sinhala: 'ඔව්', tamil: 'ஆம்' },
  no: { english: 'No', sinhala: 'නැත', tamil: 'இல்லை' },
  repeat: { english: 'Please repeat', sinhala: 'නැවත කරන්න', tamil: 'மீண்டும் செய்யவும்' },
};

interface UIStrings {
  brand: string;
  navHome: string;
  navCounter: string;
  navEnrol: string;
  navDemo: string;
  navTest: string;
  navHistory: string;
  disclaimer: string;
  heroTitle: string;
  heroSubtitle: string;
  selectCounter: string;
  selectLanguage: string;
  startCounter: string;
  tryDemo: string;
  enrolSigns: string;
  deafSideTitle: string;
  staffSideTitle: string;
  holdToSign: string;
  startSigning: string;
  stopSigning: string;
  confirmYes: string;
  confirmNo: string;
  speakAloud: string;
  replyByVoice: string;
  replyPlaceholder: string;
  sendReply: string;
  nothingSentYet: string;
  waitingStaffReply: string;
  clearTurn: string;
  demoBadge: string;
  selfTestBanner: string;
  deleteAllData: string;
}

const EN: UIStrings = {
  brand: 'SLSL Bridge',
  navHome: 'Home',
  navCounter: 'Counter',
  navEnrol: 'Enrol',
  navDemo: 'Demo',
  navTest: 'Self-Test',
  navHistory: 'History',
  disclaimer: 'Communication aid only — not a certified SLSL interpreter.',
  heroTitle: 'Clear two-way communication at every public counter',
  heroSubtitle:
    'Turn Sri Lankan Sign Language into spoken Sinhala, Tamil, and English for staff, and convert staff replies into simple trilingual text and visual icons.',
  selectCounter: 'Counter Type',
  selectLanguage: 'Preferred UI Language',
  startCounter: 'Open Counter Mode',
  tryDemo: 'Watch Interactive Demo',
  enrolSigns: 'Enrol Your Signs',
  deafSideTitle: 'Deaf Signer',
  staffSideTitle: 'Counter Staff',
  holdToSign: 'Hold to Sign',
  startSigning: 'Start Signing',
  stopSigning: 'Stop & Match',
  confirmYes: "Yes, that's what I meant",
  confirmNo: 'No, try again',
  speakAloud: 'Speak Aloud',
  replyByVoice: 'Reply by Voice',
  replyPlaceholder: 'Or type staff reply here (e.g. Please sit and wait, doctor is coming)...',
  sendReply: 'Simplify & Show',
  nothingSentYet: 'Waiting for signer confirmation before displaying or speaking.',
  waitingStaffReply: 'Confirmed message sent to staff. Waiting for staff reply...',
  clearTurn: 'New Turn',
  demoBadge: 'DEMO MODE — Scripted Counter Scenarios (Simulated Recognition)',
  selfTestBanner: 'Team test, not validated with deaf signers',
  deleteAllData: 'Delete All Data',
};

const SI: UIStrings = {
  brand: 'SLSL Bridge',
  navHome: 'මුල් පිටුව',
  navCounter: 'කවුළුව',
  navEnrol: 'ලියාපදිංචි',
  navDemo: 'ආදර්ශනය',
  navTest: 'පරීක්ෂණය',
  navHistory: 'ඉතිහාසය',
  disclaimer: 'සන්නිවේදන සහායකයක් පමණි — සහතික ලත් පරිවර්තකයෙකු නොවේ.',
  heroTitle: 'සෑම රාජ්‍ය හා සේවා කවුළුවකම පැහැදිලි දෙපස සන්නිවේදනය',
  heroSubtitle:
    'ශ්‍රී ලංකා සංඥා භාෂාව සිංහල, දෙමළ සහ ඉංග්‍රීසි භාෂාවෙන් කාර්ය මණ්ඩලයට පෙන්වා හඬ නගා කියවයි. කාර්ය මණ්ඩල පිළිතුරු සරල පෙළ සහ රූප සටහන් බවට පත් කරයි.',
  selectCounter: 'කවුළු වර්ගය',
  selectLanguage: 'මුහුණත් භාෂාව',
  startCounter: 'කවුළු මාදිලිය අරඹන්න',
  tryDemo: 'ආදර්ශන බලන්න',
  enrolSigns: 'සංඥා ඇතුළත් කරන්න',
  deafSideTitle: 'සංඥා කරන්නා',
  staffSideTitle: 'කවුළු කාර්ය මණ්ඩලය',
  holdToSign: 'ඔබාගෙන සංඥා කරන්න',
  startSigning: 'සංඥා කිරීම අරඹන්න',
  stopSigning: 'නවත්වා පරීක්ෂා කරන්න',
  confirmYes: 'ඔව්, මා අදහස් කළේ එයයි',
  confirmNo: 'නැත, නැවත උත්සාහ කරන්න',
  speakAloud: 'හඬින් කියවන්න',
  replyByVoice: 'හඬින් පිළිතුරු දෙන්න',
  replyPlaceholder: 'නැතිනම් පිළිතුර මෙහි ටයිප් කරන්න...',
  sendReply: 'සරල කර පෙන්වන්න',
  nothingSentYet: 'සංඥා කරන්නා තහවුරු කරන තෙක් කාර්ය මණ්ඩලයට නොපෙන්වයි.',
  waitingStaffReply: 'තහවුරු කළ පණිවිඩය යවන ලදී. පිළිතුරක් බලාපොරොත්තුවෙන්...',
  clearTurn: 'නව වාරයක්',
  demoBadge: 'ආදර්ශන මාදිලිය — කවුළු අවස්ථා 4 (අනුකරණය කළ හඳුනාගැනීම)',
  selfTestBanner: 'කණ්ඩායම් පරීක්ෂණය — බිහිරි ප්‍රජාව සමඟ තවමත් සත්‍යාපනය කර නැත',
  deleteAllData: 'සියලු දත්ත මකන්න',
};

const TA: UIStrings = {
  brand: 'SLSL Bridge',
  navHome: 'முகப்பு',
  navCounter: 'சேவை முகப்பு',
  navEnrol: 'பதிவு',
  navDemo: 'மாதிரி',
  navTest: 'சோதனை',
  navHistory: 'வரலாறு',
  disclaimer: 'தொடர்பு உதவி மட்டுமே — சான்றளிக்கப்பட்ட சைகை மொழிபெயர்ப்பாளர் அல்ல.',
  heroTitle: 'ஒவ்வொரு பொதுச் சேவை முகப்பிலும் தெளிவான இருவழித் தொடர்பு',
  heroSubtitle:
    'இலங்கை சைகை மொழியை சிங்களம், தமிழ் மற்றும் ஆங்கிலத்தில் ஊழியர்களுக்கு வாசித்துக் காட்டுகிறது; ஊழியர்களின் பதிலை எளிய உரை மற்றும் படங்களாக மாற்றுகிறது.',
  selectCounter: 'முகப்பு வகை',
  selectLanguage: 'விருப்பமான மொழி',
  startCounter: 'முகப்பு முறையைத் திற',
  tryDemo: 'மாதிரிகளைப் பார்',
  enrolSigns: 'சைகைகளைப் பதிவு செய்',
  deafSideTitle: 'சைகை செய்பவர்',
  staffSideTitle: 'சேவை ஊழியர்',
  holdToSign: 'அழுத்தி சைகை செய்யவும்',
  startSigning: 'சைகை தொடங்கு',
  stopSigning: 'நிறுத்தி பொருத்து',
  confirmYes: 'ஆம், நான் சொன்னது இதுதான்',
  confirmNo: 'இல்லை, மீண்டும் முயற்சி',
  speakAloud: 'ஒலியாக வாசி',
  replyByVoice: 'குரலில் பதில் சொல்லவும்',
  replyPlaceholder: 'அல்லது பதிலை இங்கே தட்டச்சு செய்யவும்...',
  sendReply: 'எளிமையாக்கி காட்டு',
  nothingSentYet: 'சைகை செய்பவர் உறுதிப்படுத்தும் வரை எதுவும் அனுப்பப்படாது.',
  waitingStaffReply: 'உறுதிப்படுத்தப்பட்ட செய்தி அனுப்பப்பட்டது. பதிலுக்காக காத்திருக்கிறது...',
  clearTurn: 'புதிய சுற்று',
  demoBadge: 'மாதிரி முறை — 4 சேவை முகப்பு காட்சிகள் (மாதிரி அடையாளம்)',
  selfTestBanner: 'குழு சோதனை — காது கேளாத பயனர்களுடன் இன்னும் சரிபார்க்கப்படவில்லை',
  deleteAllData: 'அனைத்து தரவையும் நீக்கு',
};

export function getUIStrings(lang: UILanguage): UIStrings {
  if (lang === 'si') return SI;
  if (lang === 'ta') return TA;
  return EN;
}
