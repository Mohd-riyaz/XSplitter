import type { CurrencyCode } from '@/utils/currency';

export type { CurrencyCode };

export type MemberRole = 'owner' | 'admin' | 'member';

export interface Member {
  id: string;
  name: string;
  email: string;
  preferredCurrency: CurrencyCode;
  role?: MemberRole;
  paymentHandle?: string | null;
  claimedBy?: string | null;
}

export type SplitMethod = 'equal' | 'custom' | 'shares' | 'items';

export interface ExpenseItem {
  name: string;
  amount: number;
  assignedTo: string[];
}

export interface Expense {
  id: string;
  description: string;
  amount: number;
  currency: CurrencyCode;
  paidBy: string;
  category: string;
  date: string;
  participants: string[];
  splitMethod: SplitMethod;
  customSplit?: Record<string, number>;
  splitShares?: Record<string, number>;
  /** multi-payer: memberId → amount in expense currency (sum should equal amount) */
  payers?: Record<string, number> | null;
  /** itemized split: line items each assigned to members */
  items?: ExpenseItem[];
  /** pending = awaiting admin approval (when the group requires it) */
  status?: 'pending' | 'approved';
  /** fx rate (expense currency → group base currency) captured at creation */
  fxRate?: number | null;
  recurringKey?: string;
  /** when true, the payer is not part of the split (doesn't owe their own share) */
  excludePayer?: boolean;
  /** public URL of an attached receipt photo */
  receiptUrl?: string | null;
  /** free-text #tags */
  tags?: string[];
  /** pinned to the top of the expense list */
  pinned?: boolean;
}

export type MoneyRequestStatus = 'pending' | 'approved' | 'declined' | 'paid';

export interface MoneyRequest {
  id: string;
  from: string; // member id — the requester (wants to be paid)
  to: string;   // member id — the payer (owes)
  amount: number;
  currency: CurrencyCode;
  note: string;
  status: MoneyRequestStatus;
  settlementId?: string | null;
  createdAt: string;
  resolvedAt?: string | null;
}

export interface ExpenseComment {
  id: string;
  expenseId: string;
  groupId: string;
  author: string;
  text: string;
  createdAt: string;
}

export interface Settlement {
  id: string;
  from: string; // member id
  to: string;   // member id
  amount: number;
  currency: CurrencyCode;
  note: string;
  createdAt: string;
}

export type RecurringFrequency = 'daily' | 'weekly' | 'monthly' | 'yearly';

export interface RecurringExpense {
  id: string;
  description: string;
  amount: number;
  currency: CurrencyCode;
  paidBy: string;
  category: string;
  participants: string[];
  splitMethod: SplitMethod;
  customSplit?: Record<string, number>;
  splitShares?: Record<string, number>;
  frequency: RecurringFrequency;
  nextDue: string;
}

export interface ActivityEntry {
  id: string;
  actor: string;
  action: string;
  details: string;
  createdAt: string;
}

export interface PotContribution {
  id: string;
  memberId: string;
  amount: number;
  note: string;
  createdAt: string;
}

export interface Pot {
  id: string;
  name: string;
  targetAmount: number;
  currency: CurrencyCode;
  createdBy?: string | null;
  createdAt: string;
  total: number;
  contributions: PotContribution[];
}

export interface Group {
  _id: string;
  name: string;
  description: string;
  members: Member[];
  expenses: Expense[];
  baseCurrency: CurrencyCode;
  archived?: boolean;
  icon?: string;
  budgets?: Record<string, number>;
  settlements?: Settlement[];
  recurring?: RecurringExpense[];
  requests?: MoneyRequest[];
  pots?: Pot[];
  inboundEmail?: string | null;
  requireApproval?: boolean;
  createdAt?: string;
  updatedAt?: string;
  /** profile id of the signed-in user who claimed this group (v2) */
  ownerId?: string | null;
  shareToken?: string | null;
  shareExpiresAt?: string | null;
  /** cover photo (Supabase Storage public URL) */
  coverUrl?: string | null;
}

export interface Poll {
  id: string;
  question: string;
  options: string[];
  createdBy?: string | null;
  createdAt: string;
  closed: boolean;
  votes: { optionIndex: number; count: number; voterIds: string[] }[];
  myVote?: number | null;
}

export interface GroupSummary {
  _id: string;
  name: string;
  description: string;
  baseCurrency: CurrencyCode;
  archived: boolean;
  icon?: string;
  ownerId?: string | null;
  coverUrl?: string | null;
  memberNames?: string[];
  memberCount: number;
  expenseCount: number;
  totalSpent: number; // in base currency
  latestActivityAt: string;
  updatedAt: string;
}

export interface ExpenseListProps {
  expenses: Expense[];
  groupMembers: Member[];
  baseCurrency: CurrencyCode;
  onDeleteExpense: (expenseId: string) => Promise<void>;
  groupId: string;
  groupName: string;
}

export interface UserManagementProps {
  members: Member[];
  onMemberAdded: (member: Member) => void;
}

export interface ExpenseFormProps {
  groupMembers: Member[];
  onAddExpense: (expense: Omit<Expense, 'id'>, repeat?: RecurringFrequency | 'none') => Promise<Expense | null | void>;
  baseCurrency: CurrencyCode;
  initial?: Partial<Expense>;
} 