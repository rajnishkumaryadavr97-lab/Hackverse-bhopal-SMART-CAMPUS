import fs from 'fs';
import path from 'path';
import crypto from 'crypto';

export type UserRole = 'student' | 'teacher' | 'worker' | 'admin';
export type VerificationStatus = 'pending' | 'verified' | 'rejected' | 'suspended';

export interface UserRecord {
  id: string;
  fullName: string;
  email: string;
  passwordHash: string;
  role: UserRole;
  verificationStatus: VerificationStatus;
  emailVerified: boolean;
  department: string;
  resetTokenHash?: string | null;
  resetTokenExpiresAt?: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface StudentProfileRecord {
  id: string;
  userId: string;
  enrollmentNumber: string;
  rollNumber: string;
  department: string;
  section: string;
  academicYear: string;
  interests: string[];
  createdAt: string;
}

export interface TeacherProfileRecord {
  id: string;
  userId: string;
  employeeId: string;
  department: string;
  designation: string;
  officeLocation: string;
  createdAt: string;
}

export interface WorkerProfileRecord {
  id: string;
  userId: string;
  workerId: string;
  assignedArea: string;
  workCategory: 'canteen' | 'library' | 'maintenance' | 'electricity' | 'water' | 'cleanliness' | 'it' | 'general';
  mobileNumber: string;
  createdAt: string;
}

export interface CollegeRegistryRecord {
  id: string;
  recordType: 'student' | 'teacher';
  identifier: string; // enrollmentNumber or employeeId
  secondaryIdentifier: string; // rollNumber or designation
  fullName: string;
  email: string;
  department: string;
  extraInfo: string; // section/year or designation
  createdAt: string;
}

export interface LibraryRecord {
  id: string;
  name: string;
  building: string;
  floors: number[];
  entryQrCode: string;
  reservationTimeoutMinutes: number;
}

export interface LibrarySeatRecord {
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
  updatedAt: string;
}

export interface LibrarySessionRecord {
  id: string;
  userId: string;
  userName: string;
  seatId: string | null;
  seatNumber: string | null;
  entryMethod: 'entrance_qr' | 'seat_qr' | 'manual';
  checkedInAt: string;
  checkedOutAt: string | null;
  active: boolean;
}

export interface LibraryReservationRecord {
  id: string;
  userId: string;
  seatId: string;
  seatNumber: string;
  expiresAt: string;
  status: 'active' | 'fulfilled' | 'expired' | 'cancelled';
  createdAt: string;
}

export interface CanteenTableRecord {
  id: string;
  tableNumber: string;
  zone: string;
  capacity: number;
  qrCodeValue: string;
  active: boolean;
}

export interface MenuItemRecord {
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

export type OrderStatus = 'Pending' | 'Accepted' | 'Preparing' | 'Ready' | 'Delivered' | 'Cancelled';

export interface FoodOrderRecord {
  id: string;
  orderCode: string;
  userId: string;
  customerName: string;
  tableNumber: string;
  seatLabel: string;
  items: Array<{ menuItemId: string; name: string; price: number; quantity: number }>;
  totalAmount: number;
  paymentMethod: 'cash_at_counter' | 'campus_wallet_demo';
  status: OrderStatus;
  estimatedMinutes: number;
  notes: string;
  createdAt: string;
  updatedAt: string;
}

export interface LostFoundItemRecord {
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

export interface CampusEventRecord {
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
  createdAt: string;
}

export interface EventRegistrationRecord {
  id: string;
  eventId: string;
  userId: string;
  userName: string;
  reminderEnabled: boolean;
  createdAt: string;
}

export interface MarketplaceListingRecord {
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

export type ComplaintCategory =
  | 'Electricity'
  | 'Water'
  | 'Classroom maintenance'
  | 'Cleanliness'
  | 'Internet connectivity'
  | 'Furniture'
  | 'Other campus issues';

export type ComplaintStatus = 'Submitted' | 'Assigned' | 'In Progress' | 'Resolved' | 'Rejected';

export interface ComplaintRecord {
  id: string;
  complaintCode: string;
  title: string;
  description: string;
  category: ComplaintCategory;
  priority: 'Low' | 'Medium' | 'High' | 'Urgent';
  location: string;
  imageUrl: string;
  reporterId: string;
  reporterName: string;
  assignedWorkerId: string | null;
  assignedWorkerName: string | null;
  status: ComplaintStatus;
  resolutionNotes: string;
  aiClassificationNote: string;
  createdAt: string;
  updatedAt: string;
}

export interface NotificationRecord {
  id: string;
  userId: string;
  title: string;
  message: string;
  type: 'order' | 'library' | 'event' | 'complaint' | 'announcement' | 'marketplace' | 'account';
  link: string;
  read: boolean;
  createdAt: string;
}

export interface AnnouncementRecord {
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

export interface AttendanceRecord {
  id: string;
  studentUserId: string;
  subjectCode: string;
  subjectName: string;
  facultyName: string;
  attendedClasses: number;
  totalClasses: number;
  lastUpdated: string;
}

export interface ScheduleUpdateRecord {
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

export interface WorkerTaskRecord {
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

export interface EmergencyAlertRecord {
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

export interface CampusLocationRecord {
  id: string;
  name: string;
  code: string;
  category: 'Classroom' | 'Laboratory' | 'Department' | 'Faculty Office' | 'Library' | 'Canteen' | 'Administration' | 'Auditorium';
  building: string;
  floor: string;
  description: string;
  coordinates: { x: number; y: number; lat: number; lng: number };
  hours: string;
  walkingNotes: string;
}

export interface AIChatHistoryRecord {
  id: string;
  userId: string;
  messages: Array<{
    id: string;
    role: 'user' | 'assistant';
    content: string;
    suggestedLinks?: Array<{ label: string; path: string }>;
    createdAt: string;
  }>;
  updatedAt: string;
}

export interface DepartmentRecord {
  id: string;
  code: string;
  name: string;
  headOfDepartment: string;
  building: string;
}

export interface CampusDatabase {
  users: UserRecord[];
  studentProfiles: StudentProfileRecord[];
  teacherProfiles: TeacherProfileRecord[];
  workerProfiles: WorkerProfileRecord[];
  collegeRecords: CollegeRegistryRecord[];
  departments: DepartmentRecord[];
  libraries: LibraryRecord[];
  librarySeats: LibrarySeatRecord[];
  librarySessions: LibrarySessionRecord[];
  libraryReservations: LibraryReservationRecord[];
  canteenTables: CanteenTableRecord[];
  menuItems: MenuItemRecord[];
  foodOrders: FoodOrderRecord[];
  lostFoundItems: LostFoundItemRecord[];
  campusEvents: CampusEventRecord[];
  eventRegistrations: EventRegistrationRecord[];
  marketplaceListings: MarketplaceListingRecord[];
  complaints: ComplaintRecord[];
  notifications: NotificationRecord[];
  announcements: AnnouncementRecord[];
  campusLocations: CampusLocationRecord[];
  aiChatHistories: AIChatHistoryRecord[];
  attendanceRecords: AttendanceRecord[];
  scheduleUpdates: ScheduleUpdateRecord[];
  workerTasks: WorkerTaskRecord[];
  emergencyAlerts: EmergencyAlertRecord[];
}

const DATA_DIR = path.resolve(process.cwd(), 'data');
const DB_FILE = path.join(DATA_DIR, 'campusone-db.json');

export function makeId(prefix = 'id'): string {
  return `${prefix}_${crypto.randomUUID().slice(0, 12)}`;
}

function buildSeedData(): CampusDatabase {
  const now = new Date().toISOString();
  const libId = 'lib_central_01';

  const departments: DepartmentRecord[] = [
    { id: 'dept_cs', code: 'CSE', name: 'Computer Science & Engineering', headOfDepartment: 'Dr. Meera Nair', building: 'Turing Block' },
    { id: 'dept_ec', code: 'ECE', name: 'Electronics & Communication', headOfDepartment: 'Prof. Arvind Rao', building: 'Maxwell Wing' },
    { id: 'dept_me', code: 'ME', name: 'Mechanical Engineering', headOfDepartment: 'Dr. Vikram Sethi', building: 'Watt Workshop' },
    { id: 'dept_ba', code: 'MBA', name: 'Management & Innovation', headOfDepartment: 'Dr. Elena Rostova', building: 'Atrium Hall' },
  ];

  const collegeRecords: CollegeRegistryRecord[] = [
    {
      id: 'rec_st_1',
      recordType: 'student',
      identifier: 'CS2026001',
      secondaryIdentifier: '26CS101',
      fullName: 'Aarav Sharma',
      email: 'aarav.sharma@campusone.edu',
      department: 'Computer Science & Engineering',
      extraInfo: 'Section A · 3rd Year',
      createdAt: now,
    },
    {
      id: 'rec_st_2',
      recordType: 'student',
      identifier: 'CS2026002',
      secondaryIdentifier: '26CS102',
      fullName: 'Priya Patel',
      email: 'priya.patel@campusone.edu',
      department: 'Computer Science & Engineering',
      extraInfo: 'Section A · 2nd Year',
      createdAt: now,
    },
    {
      id: 'rec_st_3',
      recordType: 'student',
      identifier: 'EC2026014',
      secondaryIdentifier: '26EC214',
      fullName: 'Rohan Kulkarni',
      email: 'rohan.k@campusone.edu',
      department: 'Electronics & Communication',
      extraInfo: 'Section B · 3rd Year',
      createdAt: now,
    },
    {
      id: 'rec_st_4',
      recordType: 'student',
      identifier: 'ME2026008',
      secondaryIdentifier: '26ME108',
      fullName: 'Ananya Verma',
      email: 'ananya.verma@campusone.edu',
      department: 'Mechanical Engineering',
      extraInfo: 'Section A · 4th Year',
      createdAt: now,
    },
    {
      id: 'rec_tc_1',
      recordType: 'teacher',
      identifier: 'EMP-CSE-104',
      secondaryIdentifier: 'Associate Professor',
      fullName: 'Dr. Meera Nair',
      email: 'meera.nair@campusone.edu',
      department: 'Computer Science & Engineering',
      extraInfo: 'Turing Block · Room T-304',
      createdAt: now,
    },
    {
      id: 'rec_tc_2',
      recordType: 'teacher',
      identifier: 'EMP-ECE-209',
      secondaryIdentifier: 'Professor',
      fullName: 'Prof. Arvind Rao',
      email: 'arvind.rao@campusone.edu',
      department: 'Electronics & Communication',
      extraInfo: 'Maxwell Wing · Room M-210',
      createdAt: now,
    },
  ];

  const libraries: LibraryRecord[] = [
    {
      id: libId,
      name: 'Central Smart Library',
      building: 'Knowledge Pavilion',
      floors: [1, 2],
      entryQrCode: 'CAMPUSONE-LIB-ENTRY-CENTRAL-01',
      reservationTimeoutMinutes: 15,
    },
  ];

  const librarySeats: LibrarySeatRecord[] = [];
  const sections = [
    { floor: 1, section: 'Quiet Study East', prefix: 'F1-Q', count: 8 },
    { floor: 1, section: 'Collaborative Pods', prefix: 'F1-C', count: 4 },
    { floor: 2, section: 'Research & Coding Deck', prefix: 'F2-R', count: 8 },
    { floor: 2, section: 'Window Reading Gallery', prefix: 'F2-W', count: 4 },
  ];

  for (const grp of sections) {
    for (let i = 1; i <= grp.count; i++) {
      const seatNumber = `${grp.prefix}${String(i).padStart(2, '0')}`;
      librarySeats.push({
        id: `seat_${seatNumber.toLowerCase()}`,
        libraryId: libId,
        seatNumber,
        floor: grp.floor,
        section: grp.section,
        hasPowerOutlet: grp.floor === 2 || i % 2 === 1,
        status: 'available',
        currentUserId: null,
        currentUserName: null,
        reservedUntil: null,
        qrCodeValue: `CAMPUSONE-SEAT-${seatNumber}`,
        updatedAt: now,
      });
    }
  }

  const canteenTables: CanteenTableRecord[] = Array.from({ length: 8 }, (_, idx) => {
    const num = `T${String(idx + 1).padStart(2, '0')}`;
    return {
      id: `table_${num.toLowerCase()}`,
      tableNumber: num,
      zone: idx < 4 ? 'Main Atrium' : 'Courtyard Terrace',
      capacity: idx % 2 === 0 ? 4 : 6,
      qrCodeValue: `CAMPUSONE-CANTEEN-TABLE-${num}`,
      active: true,
    };
  });

  const menuItems: MenuItemRecord[] = [
    {
      id: 'menu_1',
      name: 'Spiced Paneer Herb Rice Bowl',
      description: 'Char-grilled cottage cheese cubes over fragrant jeera basmati rice, roasted peppers, and lime coriander dressing.',
      category: 'Meals',
      price: 165,
      prepMinutes: 10,
      imageUrl: '/src/assets/images/canteen_masala_bowl_1796711687853.jpg',
      available: true,
      isVeg: true,
    },
    {
      id: 'menu_2',
      name: 'Artisan Pesto Sourdough Panini',
      description: 'Pressed sourdough filled with basil pesto, fresh mozzarella, vine tomatoes, and cracked pepper.',
      category: 'Sandwiches',
      price: 130,
      prepMinutes: 7,
      imageUrl: '/src/assets/images/canteen_artisan_sandwich_1796711689567.jpg',
      available: true,
      isVeg: true,
    },
    {
      id: 'menu_3',
      name: 'Cold Brew Iced Oat Latte',
      description: 'Slow-steeped house espresso poured over ice with creamy oat milk and subtle raw cane syrup.',
      category: 'Beverages',
      price: 95,
      prepMinutes: 4,
      imageUrl: '/src/assets/images/canteen_cold_coffee_1796711689638.jpg',
      available: true,
      isVeg: true,
    },
    {
      id: 'menu_4',
      name: 'Masala Chai & Bun Maska',
      description: 'Cardamom ginger brewed tea paired with warm butter-toasted brioche bun.',
      category: 'Snacks',
      price: 60,
      prepMinutes: 5,
      imageUrl: '',
      available: true,
      isVeg: true,
    },
    {
      id: 'menu_5',
      name: 'Mediterranean Chickpea Wrap',
      description: 'Whole-wheat lavash rolled with roasted chickpeas, tahini yogurt, pickled onions, and greens.',
      category: 'Meals',
      price: 140,
      prepMinutes: 8,
      imageUrl: '',
      available: true,
      isVeg: true,
    },
    {
      id: 'menu_6',
      name: 'Double Berry Protein Smoothie',
      description: 'Blueberries, strawberries, Greek yogurt, and chia seeds blended fresh to order.',
      category: 'Beverages',
      price: 110,
      prepMinutes: 4,
      imageUrl: '',
      available: true,
      isVeg: true,
    },
  ];

  // Historical completed orders for realistic Rush Predictor baseline
  const twoHoursAgo = new Date(Date.now() - 120 * 60 * 1000).toISOString();
  const oneHourAgo = new Date(Date.now() - 60 * 60 * 1000).toISOString();
  const foodOrders: FoodOrderRecord[] = [
    {
      id: 'ord_hist_1',
      orderCode: 'ORD-2401',
      userId: 'system_demo_hist',
      customerName: 'Campus Baseline Order',
      tableNumber: 'T02',
      seatLabel: 'Seat 2',
      items: [{ menuItemId: 'menu_1', name: 'Spiced Paneer Herb Rice Bowl', price: 165, quantity: 1 }],
      totalAmount: 165,
      paymentMethod: 'cash_at_counter',
      status: 'Delivered',
      estimatedMinutes: 10,
      notes: '',
      createdAt: twoHoursAgo,
      updatedAt: oneHourAgo,
    },
    {
      id: 'ord_hist_2',
      orderCode: 'ORD-2402',
      userId: 'system_demo_hist',
      customerName: 'Campus Baseline Order',
      tableNumber: 'T05',
      seatLabel: 'Seat 1',
      items: [{ menuItemId: 'menu_3', name: 'Cold Brew Iced Oat Latte', price: 95, quantity: 2 }],
      totalAmount: 190,
      paymentMethod: 'campus_wallet_demo',
      status: 'Delivered',
      estimatedMinutes: 6,
      notes: '',
      createdAt: oneHourAgo,
      updatedAt: oneHourAgo,
    },
  ];

  const lostFoundItems: LostFoundItemRecord[] = [
    {
      id: 'lf_demo_1',
      reportType: 'found',
      title: 'Navy Canvas Backpack with Silver Headphones',
      description: 'Found on the oak bench near the 1st-floor library reading windows. Has brass zippers and silver over-ear wireless headphones clipped to the strap.',
      category: 'Bags & Accessories',
      location: 'Central Smart Library · 1st Floor',
      imageUrl: '/src/assets/images/lost_found_laptop_bag_1796711690602.jpg',
      reporterId: 'campus_desk',
      reporterName: 'Library Front Desk',
      aiAnalysis: {
        summary: 'Navy blue canvas backpack with brass zippers and silver Sony-style over-ear wireless headphones.',
        tags: ['backpack', 'navy', 'canvas', 'headphones', 'silver', 'library'],
        primaryColors: ['Navy Blue', 'Silver', 'Brass'],
        suggestedMatches: [],
      },
      status: 'open',
      matchedItemId: null,
      messages: [],
      createdAt: now,
    },
    {
      id: 'lf_demo_2',
      reportType: 'lost',
      title: 'Texas Instruments Graphing Calculator',
      description: 'Left my black TI-84 Plus CE calculator on the desk after the morning Linear Algebra lecture in Turing Block.',
      category: 'Electronics',
      location: 'Turing Block · Room T-202',
      imageUrl: '',
      reporterId: 'campus_demo_student',
      reporterName: 'Aarav Sharma (Demo)',
      aiAnalysis: {
        summary: 'Black TI-84 Plus CE graphing calculator lost in Turing Block lecture room.',
        tags: ['calculator', 'ti-84', 'electronics', 'black', 'turing block'],
        primaryColors: ['Black'],
        suggestedMatches: [],
      },
      status: 'open',
      matchedItemId: null,
      messages: [],
      createdAt: now,
    },
  ];

  const nextWeek = new Date(Date.now() + 5 * 86400000).toISOString().slice(0, 10);
  const tomorrow = new Date(Date.now() + 86400000).toISOString().slice(0, 10);
  const today = new Date().toISOString().slice(0, 10);

  const campusEvents: CampusEventRecord[] = [
    {
      id: 'evt_1',
      title: 'CampusOne MLH Innovation Hackathon 2026',
      description: 'Build practical campus AI, sustainability, and civic-tech solutions across 24 hours with faculty mentors, hardware kits, and live demos in the Innovation Hub.',
      aiSummary: '24-hour student hackathon building campus AI & sustainability prototypes with mentorship and prizes.',
      category: 'Hackathon',
      eventDate: tomorrow,
      eventTime: '09:00 AM - 06:00 PM',
      venue: 'Atrium Innovation Hall',
      organizerId: 'campus_events_office',
      organizerName: 'Dr. Meera Nair',
      capacity: 180,
      bannerUrl: '/src/assets/images/event_hackathon_hall_1796711692266.jpg',
      approvalStatus: 'approved',
      createdAt: now,
    },
    {
      id: 'evt_2',
      title: 'Applied Gemini Multimodal Systems Workshop',
      description: 'Hands-on technical session covering structured JSON extraction, multimodal vision classification, and safe server-side AI architecture for student builders.',
      aiSummary: 'Technical workshop on multimodal vision analysis and structured AI endpoints.',
      category: 'Workshop',
      eventDate: today,
      eventTime: '04:00 PM - 05:30 PM',
      venue: 'Turing Block · Auditorium T-101',
      organizerId: 'campus_events_office',
      organizerName: 'CSE Student Chapter',
      capacity: 120,
      bannerUrl: '',
      approvalStatus: 'approved',
      createdAt: now,
    },
    {
      id: 'evt_3',
      title: 'Robotics & Embedded Systems Expo',
      description: 'Live showcase of autonomous rovers, FPGA accelerators, and IoT smart energy nodes built by senior ECE and Mechanical teams.',
      aiSummary: 'Showcase of student-built robotics, FPGA, and campus IoT hardware projects.',
      category: 'Exhibition',
      eventDate: nextWeek,
      eventTime: '11:00 AM - 04:00 PM',
      venue: 'Maxwell Wing · Courtyard Lab',
      organizerId: 'campus_events_office',
      organizerName: 'Prof. Arvind Rao',
      capacity: 250,
      bannerUrl: '',
      approvalStatus: 'approved',
      createdAt: now,
    },
  ];

  const marketplaceListings: MarketplaceListingRecord[] = [
    {
      id: 'mkt_1',
      title: 'Introduction to Algorithms (CLRS 4th Edition)',
      description: 'Clean hardcover copy with zero highlighter marks. Ideal for CSE 3rd semester Data Structures & Algorithms.',
      category: 'Textbook',
      department: 'Computer Science & Engineering',
      price: 650,
      condition: 'Like New',
      sellerId: 'campus_demo_seller_1',
      sellerName: 'Priya P.',
      status: 'available',
      inquiries: [],
      reportsCount: 0,
      createdAt: now,
    },
    {
      id: 'mkt_2',
      title: 'Digital Signal Processing Complete Lecture Notes',
      description: 'Bound 140-page handwritten + printed formula sheets covering DFT, FFT, and IIR filter design.',
      category: 'Notes',
      department: 'Electronics & Communication',
      price: 180,
      condition: 'Good',
      sellerId: 'campus_demo_seller_2',
      sellerName: 'Rohan K.',
      status: 'available',
      inquiries: [],
      reportsCount: 0,
      createdAt: now,
    },
    {
      id: 'mkt_3',
      title: 'Arduino Mega + Breadboard Sensor Starter Kit',
      description: 'Includes ultrasonic sensor, DHT22, jumper cables, OLED display, and protective case.',
      category: 'Lab Kit',
      department: 'Electronics & Communication',
      price: 850,
      condition: 'Mint',
      sellerId: 'campus_demo_seller_3',
      sellerName: 'Ananya V.',
      status: 'available',
      inquiries: [],
      reportsCount: 0,
      createdAt: now,
    },
  ];

  const complaints: ComplaintRecord[] = [
    {
      id: 'cmp_1',
      complaintCode: 'CMP-1041',
      title: 'Ceiling fan speed regulator unresponsive in Room T-204',
      description: 'The third-row ceiling fan near the projector screen makes a humming noise and stays on low speed.',
      category: 'Electricity',
      priority: 'Medium',
      location: 'Turing Block · Room T-204',
      imageUrl: '',
      reporterId: 'campus_demo_student',
      reporterName: 'Aarav Sharma',
      assignedWorkerId: null,
      assignedWorkerName: null,
      status: 'Submitted',
      resolutionNotes: '',
      aiClassificationNote: 'Categorized as Electricity (Medium priority) — electrical regulator inspection recommended.',
      createdAt: now,
      updatedAt: now,
    },
    {
      id: 'cmp_2',
      complaintCode: 'CMP-1042',
      title: 'Wi-Fi packet drops in Library 2nd Floor Research Deck',
      description: 'CampusNet-5G disconnects every 10 minutes near seats F2-R05 through F2-R08.',
      category: 'Internet connectivity',
      priority: 'High',
      location: 'Central Smart Library · Floor 2',
      imageUrl: '',
      reporterId: 'campus_demo_student',
      reporterName: 'Priya Patel',
      assignedWorkerId: null,
      assignedWorkerName: null,
      status: 'In Progress',
      resolutionNotes: 'IT team inspecting access point AP-LIB-2B firmware.',
      aiClassificationNote: 'High priority network disruption affecting active library study zone.',
      createdAt: now,
      updatedAt: now,
    },
  ];

  const announcements: AnnouncementRecord[] = [
    {
      id: 'ann_1',
      title: 'Extended Central Library Hours During Mid-Semester Week',
      content: 'The Central Smart Library will remain open from 7:00 AM until 11:30 PM Monday through Saturday. Students must check in via entrance QR and vacate seats cleanly on checkout to avoid reservation expiry penalties.',
      aiSummary: 'Library open 7:00 AM–11:30 PM Mon–Sat; mandatory QR check-in and timely seat checkout.',
      department: 'All Departments',
      authorId: 'campus_admin',
      authorName: 'Academic Operations Office',
      authorRole: 'admin',
      pinned: true,
      createdAt: now,
    },
    {
      id: 'ann_2',
      title: 'CSE Semester Project Milestone Reviews Schedule',
      content: 'All 3rd-year Computer Science sections must submit architecture diagrams and live demo repositories by Friday 5:00 PM at Turing Block Lab T-301.',
      aiSummary: '3rd-year CSE project demos & diagrams due Friday 5:00 PM in Lab T-301.',
      department: 'Computer Science & Engineering',
      authorId: 'campus_faculty',
      authorName: 'Dr. Meera Nair',
      authorRole: 'teacher',
      pinned: false,
      createdAt: now,
    },
  ];

  const campusLocations: CampusLocationRecord[] = [
    {
      id: 'loc_1',
      name: 'Central Smart Library',
      code: 'LIB-01',
      category: 'Library',
      building: 'Knowledge Pavilion',
      floor: 'Floors 1 & 2',
      description: 'QR-enabled quiet study hall, collaborative pods, and 2nd-floor coding research deck.',
      coordinates: { x: 48, y: 34, lat: 37.4279, lng: -122.1701 },
      hours: '07:00 AM - 11:30 PM',
      walkingNotes: 'Walk north from Main Atrium Plaza past the reflecting courtyard; glass entrance is on your right.',
    },
    {
      id: 'loc_2',
      name: 'Smart Canteen & Atrium Cafe',
      code: 'CAN-01',
      category: 'Canteen',
      building: 'Student Commons',
      floor: 'Ground Floor',
      description: 'Digital table-QR dining hall serving hot meals, espresso bar, and grab-and-go snacks.',
      coordinates: { x: 26, y: 58, lat: 37.4271, lng: -122.1708 },
      hours: '07:30 AM - 09:00 PM',
      walkingNotes: 'Located on the west side of the central quad, ground level.',
    },
    {
      id: 'loc_3',
      name: 'Computer Lab & AI Research Studio',
      code: 'LAB-T301',
      category: 'Laboratory',
      building: 'Turing Block',
      floor: '3rd Floor',
      description: '80-workstation Linux/GPU computing laboratory for algorithms, AI, and systems coursework.',
      coordinates: { x: 72, y: 28, lat: 37.4282, lng: -122.1689 },
      hours: '08:00 AM - 08:00 PM',
      walkingNotes: 'Enter Turing Block East Wing, take the elevator to Floor 3, turn left past the faculty lounge.',
    },
    {
      id: 'loc_4',
      name: 'Examination & Registrar Department',
      code: 'ADM-102',
      category: 'Administration',
      building: 'Founders Admin Hall',
      floor: '1st Floor',
      description: 'Official transcripts, exam hall tickets, academic verification, and grade records.',
      coordinates: { x: 52, y: 74, lat: 37.4267, lng: -122.1696 },
      hours: '09:00 AM - 05:00 PM',
      walkingNotes: 'Straight south from the central clocktower walkway, ground lobby counter 2.',
    },
    {
      id: 'loc_5',
      name: 'Atrium Innovation Hall',
      code: 'AUD-01',
      category: 'Auditorium',
      building: 'Atrium Hall',
      floor: 'Ground Floor',
      description: 'Main collegiate hackathon venue, guest lectures, and student club showcases.',
      coordinates: { x: 34, y: 24, lat: 37.4284, lng: -122.1705 },
      hours: '08:00 AM - 10:00 PM',
      walkingNotes: 'Northwest corner of campus next to the glass library bridge.',
    },
    {
      id: 'loc_6',
      name: 'Dr. Meera Nair Office (CSE HOD)',
      code: 'FAC-T304',
      category: 'Faculty Office',
      building: 'Turing Block',
      floor: '3rd Floor',
      description: 'Department of Computer Science & Engineering Head Office and advising desk.',
      coordinates: { x: 76, y: 36, lat: 37.428, lng: -122.1687 },
      hours: '10:00 AM - 04:30 PM',
      walkingNotes: 'Adjacent to Computer Lab T-301 on Turing Block Floor 3.',
    },
    {
      id: 'loc_7',
      name: 'Electronics & Robotics Lab',
      code: 'LAB-M205',
      category: 'Laboratory',
      building: 'Maxwell Wing',
      floor: '2nd Floor',
      description: 'Oscilloscopes, embedded microcontroller benches, and PCB soldering stations.',
      coordinates: { x: 78, y: 64, lat: 37.427, lng: -122.1686 },
      hours: '08:30 AM - 06:30 PM',
      walkingNotes: 'Southeast quad beside Watt Mechanical Workshop.',
    },
    {
      id: 'loc_8',
      name: 'Lecture Hall T-202',
      code: 'CLS-T202',
      category: 'Classroom',
      building: 'Turing Block',
      floor: '2nd Floor',
      description: 'Tiered 110-seat smart classroom with dual laser projection and lecture capture.',
      coordinates: { x: 68, y: 42, lat: 37.4277, lng: -122.1691 },
      hours: '08:00 AM - 06:00 PM',
      walkingNotes: 'Turing Block 2nd Floor central corridor.',
    },
  ];

  const attendanceRecords: AttendanceRecord[] = [
    {
      id: 'att_1',
      studentUserId: 'template_default',
      subjectCode: 'CS-301',
      subjectName: 'Data Structures & Algorithms',
      facultyName: 'Dr. Meera Nair',
      attendedClasses: 34,
      totalClasses: 38,
      lastUpdated: now,
    },
    {
      id: 'att_2',
      studentUserId: 'template_default',
      subjectCode: 'CS-304',
      subjectName: 'Database Management Systems',
      facultyName: 'Dr. R. Subramanian',
      attendedClasses: 27,
      totalClasses: 32,
      lastUpdated: now,
    },
    {
      id: 'att_3',
      studentUserId: 'template_default',
      subjectCode: 'EC-205',
      subjectName: 'Digital Logic & Architecture',
      facultyName: 'Prof. Arvind Rao',
      attendedClasses: 21,
      totalClasses: 30,
      lastUpdated: now,
    },
    {
      id: 'att_4',
      studentUserId: 'template_default',
      subjectCode: 'AI-310',
      subjectName: 'Applied Machine Learning',
      facultyName: 'Dr. Meera Nair',
      attendedClasses: 24,
      totalClasses: 26,
      lastUpdated: now,
    },
  ];

  const scheduleUpdates: ScheduleUpdateRecord[] = [
    {
      id: 'sch_1',
      courseCode: 'CS-301',
      courseName: 'Data Structures & Algorithms',
      department: 'Computer Science & Engineering',
      changeType: 'Rescheduled',
      originalSlot: 'Today · 11:00 AM',
      updatedSlot: 'Today · 02:30 PM',
      room: 'Turing Block · Room T-202',
      reason: 'Shifted to afternoon slot due to morning departmental lab calibration.',
      teacherId: 'campus_faculty',
      teacherName: 'Dr. Meera Nair',
      createdAt: now,
    },
  ];

  const workerTasks: WorkerTaskRecord[] = [
    {
      id: 'tsk_1',
      title: 'Inspect 2nd Floor Library Power Outlets (F2-R01 to F2-R08)',
      description: 'Verify surge strips and desk power sockets before evening study hours.',
      area: 'Central Smart Library · Floor 2',
      category: 'electricity',
      priority: 'High',
      dueTime: '11:30 AM',
      status: 'Pending',
      assignedToId: null,
      assignedToName: 'All Campus Maintenance',
      notes: '',
      createdAt: now,
      updatedAt: now,
    },
    {
      id: 'tsk_2',
      title: 'Restock Canteen Coffee Bar & Check Table QR Stickers',
      description: 'Ensure Tables T01–T08 have readable QR placards and sanitize counters.',
      area: 'Smart Canteen & Atrium',
      category: 'canteen',
      priority: 'Medium',
      dueTime: '01:00 PM',
      status: 'In Progress',
      assignedToId: null,
      assignedToName: 'Canteen & Atrium Team',
      notes: 'Tables T01-T04 checked.',
      createdAt: now,
      updatedAt: now,
    },
    {
      id: 'tsk_3',
      title: 'Morning Classroom Projector & AC Check (Turing Block)',
      description: 'Confirm laser projectors and ventilation fans in rooms T-201 to T-205.',
      area: 'Turing Block · 2nd Floor',
      category: 'maintenance',
      priority: 'Medium',
      dueTime: '09:30 AM',
      status: 'Completed',
      assignedToId: null,
      assignedToName: 'Facility Operations',
      notes: 'Rooms T-201, T-202, T-203 cleared; T-204 fan ticket logged.',
      createdAt: now,
      updatedAt: now,
    },
  ];

  const emergencyAlerts: EmergencyAlertRecord[] = [
    {
      id: 'emg_1',
      title: 'Scheduled Water Pressure Maintenance — Maxwell Wing Restrooms',
      message: 'Water supply in Maxwell Wing 2nd Floor restrooms is temporarily isolated for valve replacement until 03:00 PM. Use Knowledge Pavilion or Atrium facilities.',
      severity: 'High',
      location: 'Maxwell Wing · 2nd Floor',
      reportedById: 'campus_ops',
      reportedByName: 'Campus Facilities Desk',
      reportedByRole: 'admin',
      active: true,
      createdAt: now,
    },
  ];

  return {
    users: [],
    studentProfiles: [],
    teacherProfiles: [],
    workerProfiles: [],
    collegeRecords,
    departments,
    libraries,
    librarySeats,
    librarySessions: [],
    libraryReservations: [],
    canteenTables,
    menuItems,
    foodOrders,
    lostFoundItems,
    campusEvents,
    eventRegistrations: [],
    marketplaceListings,
    complaints,
    notifications: [],
    announcements,
    campusLocations,
    aiChatHistories: [],
    attendanceRecords,
    scheduleUpdates,
    workerTasks,
    emergencyAlerts,
  };
}

let dbCache: CampusDatabase | null = null;
let writeQueue: Promise<void> = Promise.resolve();

function ensureLoaded(): CampusDatabase {
  if (dbCache) return dbCache;

  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }

  if (fs.existsSync(DB_FILE)) {
    try {
      const raw = fs.readFileSync(DB_FILE, 'utf8');
      const parsed = JSON.parse(raw) as Partial<CampusDatabase>;
      const seed = buildSeedData();
      dbCache = {
        ...seed,
        ...parsed,
        attendanceRecords: parsed.attendanceRecords?.length ? parsed.attendanceRecords : seed.attendanceRecords,
        scheduleUpdates: parsed.scheduleUpdates?.length ? parsed.scheduleUpdates : seed.scheduleUpdates,
        workerTasks: parsed.workerTasks?.length ? parsed.workerTasks : seed.workerTasks,
        emergencyAlerts: parsed.emergencyAlerts?.length ? parsed.emergencyAlerts : seed.emergencyAlerts,
      };
      return dbCache;
    } catch (err) {
      console.warn('[Store] Failed reading existing DB JSON, re-seeding:', err);
    }
  }

  dbCache = buildSeedData();
  fs.writeFileSync(DB_FILE, JSON.stringify(dbCache, null, 2), 'utf8');
  return dbCache;
}

export function getDb(): CampusDatabase {
  return ensureLoaded();
}

export async function saveDb(): Promise<void> {
  const snapshot = ensureLoaded();
  writeQueue = writeQueue.then(async () => {
    if (!fs.existsSync(DATA_DIR)) {
      fs.mkdirSync(DATA_DIR, { recursive: true });
    }
    const tmpPath = `${DB_FILE}.tmp`;
    await fs.promises.writeFile(tmpPath, JSON.stringify(snapshot, null, 2), 'utf8');
    await fs.promises.rename(tmpPath, DB_FILE);
  });
  return writeQueue;
}

// Mutex lock for atomic operations (seat booking, order creation, admin bootstrap)
let mutexChain: Promise<unknown> = Promise.resolve();

export async function withDbLock<T>(fn: (db: CampusDatabase) => Promise<T> | T): Promise<T> {
  const run = mutexChain.then(async () => {
    const db = ensureLoaded();
    const result = await fn(db);
    await saveDb();
    return result;
  });
  mutexChain = run.catch(() => undefined);
  return run;
}

export async function resetDemoData(): Promise<CampusDatabase> {
  return withDbLock((db) => {
    const fresh = buildSeedData();
    // Preserve registered users & profiles while restoring campus catalog/demo records
    db.collegeRecords = fresh.collegeRecords;
    db.departments = fresh.departments;
    db.libraries = fresh.libraries;
    db.librarySeats = fresh.librarySeats;
    db.canteenTables = fresh.canteenTables;
    db.menuItems = fresh.menuItems;
    db.campusEvents = fresh.campusEvents;
    db.marketplaceListings = fresh.marketplaceListings;
    db.lostFoundItems = fresh.lostFoundItems;
    db.complaints = fresh.complaints;
    db.announcements = fresh.announcements;
    db.campusLocations = fresh.campusLocations;
    return db;
  });
}
