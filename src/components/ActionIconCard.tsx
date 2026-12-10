import {
  CheckCircle2,
  Clock,
  CreditCard,
  FileText,
  GlassWater,
  PenLine,
  RotateCcw,
  ShieldAlert,
  Stethoscope,
  UserCheck,
  XCircle,
} from 'lucide-react';
import type { ReplyIconKey } from '../agents/prompts';
import { REPLY_ICON_LABELS } from '../i18n/translations';

interface ActionIconCardProps {
  iconKey: ReplyIconKey;
}

const ICON_CONFIG: Record<
  ReplyIconKey,
  {
    Icon: typeof Clock;
    bgClass: string;
    borderClass: string;
    badgeClass: string;
    iconClass: string;
  }
> = {
  wait: {
    Icon: Clock,
    bgClass: 'bg-[#FFF5E6] dark:bg-[#2C2014]',
    borderClass: 'border-[#EBC89A] dark:border-[#78542C]',
    badgeClass: 'bg-[#FCE6C5] dark:bg-[#3F2D1B]',
    iconClass: 'text-[#A65E18] dark:text-[#F4B878]',
  },
  sit: {
    Icon: UserCheck,
    bgClass: 'bg-[#FDF0E9] dark:bg-[#2E1E17]',
    borderClass: 'border-[#E7BCA7] dark:border-[#784934]',
    badgeClass: 'bg-[#F8DEC9] dark:bg-[#422B20]',
    iconClass: 'text-[#9E4E2E] dark:text-[#F0A886]',
  },
  sign_here: {
    Icon: PenLine,
    bgClass: 'bg-[#FAF2E8] dark:bg-[#2A2018]',
    borderClass: 'border-[#DFC3A6] dark:border-[#6B4E35]',
    badgeClass: 'bg-[#F3DFCA] dark:bg-[#3B2C20]',
    iconClass: 'text-[#8B532B] dark:text-[#E7B68A]',
  },
  pay: {
    Icon: CreditCard,
    bgClass: 'bg-[#FFF3E3] dark:bg-[#2E2012]',
    borderClass: 'border-[#ECC08C] dark:border-[#7C4E22]',
    badgeClass: 'bg-[#FCE0BA] dark:bg-[#422D18]',
    iconClass: 'text-[#B35812] dark:text-[#F7AE68]',
  },
  doctor: {
    Icon: Stethoscope,
    bgClass: 'bg-[#F7F5EC] dark:bg-[#212419]',
    borderClass: 'border-[#C9CEAE] dark:border-[#4F5738]',
    badgeClass: 'bg-[#E9ECD9] dark:bg-[#2F3522]',
    iconClass: 'text-[#4F6B3A] dark:text-[#A9C98E]',
  },
  police: {
    Icon: ShieldAlert,
    bgClass: 'bg-[#F6EFEA] dark:bg-[#271D18]',
    borderClass: 'border-[#D5BFB2] dark:border-[#63483B]',
    badgeClass: 'bg-[#EAD9CE] dark:bg-[#382922]',
    iconClass: 'text-[#7B4B36] dark:text-[#DCAC96]',
  },
  documents: {
    Icon: FileText,
    bgClass: 'bg-[#F9EFE8] dark:bg-[#291E18]',
    borderClass: 'border-[#DEC2B0] dark:border-[#6B4B39]',
    badgeClass: 'bg-[#F0DDD0] dark:bg-[#3B2B22]',
    iconClass: 'text-[#874F35] dark:text-[#E5B298]',
  },
  water: {
    Icon: GlassWater,
    bgClass: 'bg-[#FBF4EE] dark:bg-[#261E19]',
    borderClass: 'border-[#E0CBB9] dark:border-[#624E3E]',
    badgeClass: 'bg-[#F2E2D4] dark:bg-[#382C24]',
    iconClass: 'text-[#8C5C3C] dark:text-[#E3BC9D]',
  },
  yes: {
    Icon: CheckCircle2,
    bgClass: 'bg-[#F2F6EE] dark:bg-[#1B261C]',
    borderClass: 'border-[#B9CFAF] dark:border-[#3F5C41]',
    badgeClass: 'bg-[#E1ECD9] dark:bg-[#263827]',
    iconClass: 'text-[#3D6B48] dark:text-[#98CFA2]',
  },
  no: {
    Icon: XCircle,
    bgClass: 'bg-[#FDF0F0] dark:bg-[#30181A]',
    borderClass: 'border-[#E8B5B8] dark:border-[#78383E]',
    badgeClass: 'bg-[#FAD9DC] dark:bg-[#452125]',
    iconClass: 'text-[#A83842] dark:text-[#F29BA3]',
  },
  repeat: {
    Icon: RotateCcw,
    bgClass: 'bg-[#FAF0EC] dark:bg-[#2C1C1B]',
    borderClass: 'border-[#E3BFB6] dark:border-[#6E443F]',
    badgeClass: 'bg-[#F3DDD6] dark:bg-[#3D2725]',
    iconClass: 'text-[#964A3E] dark:text-[#ECA69B]',
  },
};

export function ActionIconCard({ iconKey }: ActionIconCardProps) {
  const cfg = ICON_CONFIG[iconKey] ?? ICON_CONFIG.wait;
  const labels = REPLY_ICON_LABELS[iconKey] ?? REPLY_ICON_LABELS.wait;
  const { Icon } = cfg;

  return (
    <div
      className={`flex flex-col items-center justify-center rounded-2xl border-2 p-4 text-center shadow-xs transition-transform hover:-translate-y-0.5 ${cfg.bgClass} ${cfg.borderClass}`}
    >
      <div className={`mb-2.5 flex h-14 w-14 items-center justify-center rounded-2xl ${cfg.badgeClass}`}>
        <Icon className={`h-8 w-8 ${cfg.iconClass}`} strokeWidth={2.2} />
      </div>
      <span className="text-base font-bold text-[#2B1D16] dark:text-[#FAF3EC] leading-snug">
        {labels.english}
      </span>
      <span className="text-sm font-semibold text-[#5A4033] dark:text-[#E5D3C4] mt-0.5 leading-snug">
        {labels.sinhala}
      </span>
      <span className="text-sm font-semibold text-[#5A4033] dark:text-[#E5D3C4] mt-0.5 leading-snug">
        {labels.tamil}
      </span>
    </div>
  );
}
