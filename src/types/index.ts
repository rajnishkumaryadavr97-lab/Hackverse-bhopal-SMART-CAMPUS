export type UserRole = 'student' | 'teacher' | 'worker' | 'admin';
export type VerificationStatus = 'pending' | 'verified' | 'rejected' | 'suspended';

export interface StudentProfile {
  id: string;
  userId: string;
  enrollmentNumber: string;
  rollNumber: string;
  department: string;
  section: string;
  academicYear: string;
  interests: string[];
}

export interface TeacherProfile {
  id: string;
  userId: string;
  employeeId: string;
  department: string;
  designation: string;
  officeLocation: string;
}

export interface WorkerProfile {
  id: string;
  userId: string;
  workerId: string;
  assignedArea: string;
  workCategory: string;
  mobileNumber: string;
}

export interface User {
  id: string;
  fullName: string;
  email: string;
  role: UserRole;
  verificationStatus: VerificationStatus;
  emailVerified: boolean;
  department: string;
  createdAt: string;
  studentProfile?: StudentProfile | null;
  teacherProfile?: TeacherProfile | null;
  workerProfile?: WorkerProfile | null;
}

export interface LibrarySeat {
  id: string;
  libraryId: string;
  seatNumber: string;
  floor: number;
  section: string;
  hasPowerOutlet: boolean;
  status: 'available' | 'reserved' | 'occupied' | 'maintenance';
  currentUserId: string | null;
  currentUserName: string | null;
  reservedUntil: string | null;
  qrCodeValue: string;
}

export interface MenuItem {
  id: string;
  name: string;
  description: string;
  category: string;
  price: number;
  prepMinutes: number;
  imageUrl: string;
  available: boolean;
  isVeg: boolean;
}

export interface CanteenTable {
  id: string;
  tableNumber: string;
  zone: string;
  capacity: number;
  qrCodeValue: string;
  qrDataUrl?: string;
  active: boolean;
}

export type OrderStatus = 'Pending' | 'Accepted' | 'Preparing' | 'Ready' | 'Delivered' | 'Cancelled';

export interface FoodOrder {
  id: string;
  orderCode: string;
  userId: string;
  customerName: string;
  tableNumber: string;
  seatLabel: string;
  items: Array<{ menuItemId: string; name: string; price: number; quantity: number }>;
  totalAmount: number;
  paymentMethod: string;
  status: OrderStatus;
  estimatedMinutes: number;
  notes: string;
  createdAt: string;
  updatedAt: string;
}

export interface LostFoundItem {
  id: string;
  reportType: 'lost' | 'found';
  title: string;
  description: string;
  category: string;
  location: string;
  imageUrl: string;
  reporterId: string;
  reporterName: string;
  aiAnalysis?: {
    summary: string;
    tags: string[];
    primaryColors: string[];
    suggestedMatches: string[];
  };
  status: 'open' | 'match_pending' | 'resolved' | 'archived';
  matchedItemId: string | null;
  messages: Array<{
    id: string;
    senderId: string;
    senderAlias: string;
    body: string;
    createdAt: string;
  }>;
  createdAt: string;
}

export interface CampusEvent {
  id: string;
  title: string;
  description: string;
  aiSummary: string;
  category: string;
  eventDate: string;
  eventTime: string;
  venue: string;
  organizerId: string;
  organizerName: string;
  capacity: number;
  bannerUrl: string;
  approvalStatus: 'pending' | 'approved' | 'rejected';
  registeredCount?: number;
  isRegistered?: boolean;
}

export interface MarketplaceListing {
  id: string;
  title: string;
  description: string;
  category: 'Textbook' | 'Notes' | 'Lab Kit' | 'Hardware' | 'Other';
  department: string;
  price: number;
  condition: string;
  sellerId: string;
  sellerName: string;
  status: 'available' | 'sold' | 'flagged' | 'removed';
  inquiries: Array<{
    id: string;
    buyerId: string;
    buyerAlias: string;
    message: string;
    createdAt: string;
  }>;
  reportsCount: number;
  createdAt: string;
}

export interface ComplaintItem {
  id: string;
  complaintCode: string;
  title: string;
  description: string;
  category: string;
  priority: 'Low' | 'Medium' | 'High' | 'Urgent';
  location: string;
  imageUrl: string;
  reporterId: string;
  reporterName: string;
  assignedWorkerId: string | null;
  assignedWorkerName: string | null;
  status: 'Submitted' | 'Assigned' | 'In Progress' | 'Resolved' | 'Rejected';
  resolutionNotes: string;
  aiClassificationNote: string;
  createdAt: string;
  updatedAt: string;
}

export interface CampusLocation {
  id: string;
  name: string;
  code: string;
  category: string;
  building: string;
  floor: string;
  description: string;
  coordinates: { x: number; y: number; lat: number; lng: number };
  hours: string;
  walkingNotes: string;
}

export interface AnnouncementItem {
  id: string;
  title: string;
  content: string;
  aiSummary: string;
  department: string;
  authorId: string;
  authorName: string;
  authorRole: string;
  pinned: boolean;
  createdAt: string;
}

export interface NotificationItem {
  id: string;
  userId: string;
  title: string;
  message: string;
  type: string;
  link: string;
  read: boolean;
  createdAt: string;
}

export interface AttendanceItem {
  id: string;
  studentUserId: string;
  subjectCode: string;
  subjectName: string;
  facultyName: string;
  attendedClasses: number;
  totalClasses: number;
  lastUpdated: string;
}

export interface AttendanceSummary {
  totalAttended: number;
  totalClasses: number;
  percentage: number;
  status: 'Safe' | 'Below 75%';
}

export interface StudentDirectoryEntry {
  id: string;
  fullName: string;
  email: string;
  department: string;
  enrollmentNumber: string;
  rollNumber: string;
  section: string;
}

export interface ScheduleUpdateItem {
  id: string;
  courseCode: string;
  courseName: string;
  department: string;
  changeType: 'Cancelled' | 'Rescheduled' | 'Room Changed';
  originalSlot: string;
  updatedSlot: string;
  room: string;
  reason: string;
  teacherId: string;
  teacherName: string;
  createdAt: string;
}

export interface WorkerTaskItem {
  id: string;
  title: string;
  description: string;
  area: string;
  category: string;
  priority: 'Low' | 'Medium' | 'High';
  dueTime: string;
  status: 'Pending' | 'In Progress' | 'Completed';
  assignedToId: string | null;
  assignedToName: string;
  notes: string;
  createdAt: string;
  updatedAt: string;
}

export interface EmergencyAlertItem {
  id: string;
  title: string;
  message: string;
  severity: 'High' | 'Critical';
  location: string;
  reportedById: string;
  reportedByName: string;
  reportedByRole: string;
  active: boolean;
  createdAt: string;
}

export interface LectureNotesResult {
  title: string;
  learningObjectives: string[];
  sections: Array<{ heading: string; keyPoints: string[]; example: string }>;
  summary: string;
  aiPowered: boolean;
}

export interface QuizQuestionItem {
  question: string;
  options: string[];
  correctIndex: number;
  explanation: string;
}

export interface QuizGenerationResult {
  title: string;
  questions: QuizQuestionItem[];
  aiPowered: boolean;
}

