export type MenuTab =
  | 'dashboard'
  | 'booking'
  | 'billing'
  | 'expenses'
  | 'clients'
  | 'operations'
  | 'packages'
  | 'calculator'
  | 'reports';

export type EventCategory =
  | 'Wedding'
  | 'Akad'
  | 'Resepsi'
  | 'Prewedding'
  | 'Engagement'
  | 'Wisuda'
  | 'Commercial'
  | 'Family'
  | (string & {});

export type LeadSource =
  | 'Instagram Ads'
  | 'Instagram Organik'
  | 'TikTok'
  | 'WO Rekanan'
  | 'Referral Client'
  | 'Google / Website'
  | 'Lainnya';

export type DocStatus =
  | 'Draft'
  | 'Belum Dibayar'
  | 'DP Masuk'
  | 'Lunas'
  | 'Jatuh Tempo'
  | 'Disetujui';

export type EditingStage =
  | 'Menunggu Pemotretan'
  | 'Backup & Seleksi Foto'
  | 'Proses Editing'
  | 'Revisi Client'
  | 'Selesai & Link G-Drive Terkirim';

export type GearStatus = 'Tersedia di Studio' | 'Dipakai Event' | 'Sedang Servis';
export type PrintStatus =
  | 'Belum Diproses'
  | 'Proses Cetak'
  | 'Selesai/Ready'
  | 'Diserahkan ke Client';

export interface RundownItem {
  id: string;
  time: string;
  activity: string;
}

export interface FamilyShotItem {
  id: string;
  groupName: string;
}

export interface BlockedDateItem {
  date: string;
  reason: string;
}

export interface StudioSettings {
  name: string;
  tagline: string;
  address: string;
  whatsapp: string;
  email: string;
  instagram: string;
  bankName: string;
  bankAccountNumber: string;
  bankAccountHolder: string;
  signatureDataUrl: string;
  termsAndConditions: string;
  adminPin?: string;
  adminWhitelistEmails?: string;
  telegramBotToken?: string;
  telegramChatId?: string;
  maxBookingsPerDay?: number;
}

export interface Client {
  id: string;
  name: string;
  whatsapp: string;
  instagram: string;
  address: string;
  notes: string;
  leadSource?: LeadSource;
  referralPartner?: string;
  createdAt: string;
}

export interface PackageItem {
  id: string;
  name: string;
  type: 'Paket Utama' | 'Add-On' | 'Paket Khusus';
  category: EventCategory | 'Semua';
  price: number;
  basePrice?: number;
  accommodationFee?: number;
  clientLabel?: string;
  workHours: number;
  editedPhotos: string;
  printDeliverables: string;
  crewCount: number;
  description: string;
}

export interface Booking {
  id: string;
  clientId: string;
  clientName: string;
  whatsapp: string;
  category: EventCategory;
  date: string;
  startTime: string;
  endTime: string;
  location: string;
  packageId: string;
  packageName: string;
  notes: string;
  crewIds: string[];
  editingStage: EditingStage;
  gdriveLink: string;
  leadSource?: LeadSource;
  referralPartner?: string;
  referralCommission?: number;
  referralPaid?: boolean;
  moodboardLink?: string;
  rundownItems?: RundownItem[];
  familyShotList?: FamilyShotItem[];
  clientSignatureDataUrl?: string;
  signedAt?: string;
  googleCalendarEventId?: string;
  createdAt: string;
}

export interface LineItem {
  id: string;
  description: string;
  qty: number;
  price: number;
}

export interface PaymentRecord {
  id: string;
  label: string;
  amount: number;
  date: string;
  method: string;
  notes?: string;
  receiptDataUrl?: string;
  receiptFileName?: string;
}

export interface BillingDoc {
  id: string;
  docNumber: string;
  type: 'Quotation' | 'Invoice';
  clientId: string;
  clientName: string;
  clientWhatsapp: string;
  bookingId?: string;
  eventCategory: EventCategory;
  eventDate: string;
  issueDate: string;
  dueDate: string;
  items: LineItem[];
  discount: number;
  status: DocStatus;
  payments: PaymentRecord[];
  notes: string;
  convertedFromQuoId?: string;
  convertedToInvId?: string;
  clientSignatureDataUrl?: string;
  signedAt?: string;
}

export interface Freelancer {
  id: string;
  name: string;
  role: 'Second Photographer' | 'Videographer' | 'Editor' | 'Asisten Lighting' | 'Drone Pilot';
  whatsapp: string;
  email?: string;
  accountInfo: string;
  standardRate: number;
  portalPin?: string;
  requireGoogleAuth?: boolean;
}

export interface FreelanceFee {
  id: string;
  freelancerId: string;
  freelancerName: string;
  role: string;
  bookingId: string;
  eventLabel: string;
  sessionType?: string;
  date: string;
  amount: number;
  status: 'Belum Dibayar' | 'DP Masuk' | 'Sudah Transfer';
  paidDate?: string;
  notes?: string;
  receiptDataUrl?: string;
  receiptFileName?: string;
  slipNumber?: string;
  payments?: PaymentRecord[];
}

export type ExpenseCategory =
  | 'Sewa Lensa/Kamera'
  | 'Cetak Album & Frame'
  | 'Transportasi & Akomodasi Crew'
  | 'Konsumsi'
  | 'Langganan Software/Cloud'
  | 'Marketing'
  | 'Operasional Studio';

export interface Expense {
  id: string;
  title: string;
  category: ExpenseCategory;
  date: string;
  amount: number;
  bookingId?: string;
  notes: string;
}

export interface GearItem {
  id: string;
  name: string;
  category: 'Kamera' | 'Lensa' | 'Lighting' | 'Drone' | 'Audio & Memori';
  serialCode: string;
  status: GearStatus;
  assignedBookingId?: string;
  notes: string;
}

export interface PrintOrder {
  id: string;
  bookingId: string;
  clientName: string;
  vendorName: string;
  itemDescription: string;
  cost: number;
  status: PrintStatus;
  orderDate: string;
  estimatedDoneDate: string;
  notes: string;
}

export interface AppData {
  studioSettings: StudioSettings;
  clients: Client[];
  packages: PackageItem[];
  bookings: Booking[];
  billingDocs: BillingDoc[];
  freelancers: Freelancer[];
  freelanceFees: FreelanceFee[];
  expenses: Expense[];
  gears: GearItem[];
  printOrders: PrintOrder[];
  blockedDates?: BlockedDateItem[];
}

export interface WhatsAppPayload {
  clientName: string;
  phone: string;
  eventCategory?: string;
  eventDate?: string;
  eventTime?: string;
  location?: string;
  docNumber?: string;
  totalAmount?: number;
  paidAmount?: number;
  remainingAmount?: number;
  gdriveLink?: string;
}

export interface ClientPaymentSubmission {
  id: string;
  bookingId: string;
  clientName: string;
  docNumber?: string;
  label: string;
  amount: number;
  date: string;
  method: string;
  senderName: string;
  notes?: string;
  receiptDataUrl?: string;
  receiptFileName?: string;
  submittedAt: string;
}

export interface ClientPortalSnapshot {
  studioName: string;
  studioTagline: string;
  studioWhatsapp: string;
  studioAddress: string;
  bankName: string;
  bankAccountNumber: string;
  bankAccountHolder: string;
  termsAndConditions: string;
  clientName: string;
  category: EventCategory;
  date: string;
  startTime: string;
  endTime: string;
  location: string;
  packageName: string;
  editingStage: EditingStage;
  gdriveLink: string;
  docNumber?: string;
  totalAmount: number;
  paidAmount: number;
  remainingAmount: number;
  paymentStatus?: string;
  payments: PaymentRecord[];
  pendingConfirmations?: ClientPaymentSubmission[];
  moodboardLink?: string;
  rundownItems?: RundownItem[];
  familyShotList?: FamilyShotItem[];
  clientSignatureDataUrl?: string;
  signedAt?: string;
}

export interface CrewPortalSnapshot {
  studioSettings: {
    name: string;
    tagline: string;
    address: string;
    whatsapp: string;
    signatureDataUrl: string;
  };
  freelancer: {
    id: string;
    name: string;
    role: Freelancer['role'];
    accountInfo: string;
  };
  schedules: Booking[];
  fees: FreelanceFee[];
  gears: GearItem[];
  security: {
    requireGoogleAuth: boolean;
    allowedEmailHash?: string;
    pinHash?: string;
    googleClientId?: string;
  };
}
