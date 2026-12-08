import mongoose, { Schema } from 'mongoose';

const userSchema = new Schema(
  {
    fullName: { type: String, required: true, trim: true },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true, index: true },
    passwordHash: { type: String, required: true },
    role: { type: String, enum: ['student', 'teacher', 'worker', 'admin'], required: true, index: true },
    verificationStatus: {
      type: String,
      enum: ['pending', 'verified', 'rejected', 'suspended'],
      default: 'pending',
      index: true,
    },
    emailVerified: { type: Boolean, default: false },
    department: { type: String, default: '' },
    resetTokenHash: { type: String, default: null },
    resetTokenExpiresAt: { type: Date, default: null },
  },
  { timestamps: true }
);

const studentProfileSchema = new Schema(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, unique: true },
    enrollmentNumber: { type: String, required: true, unique: true, index: true },
    rollNumber: { type: String, required: true, unique: true, index: true },
    department: { type: String, required: true },
    section: { type: String, required: true },
    academicYear: { type: String, required: true },
    interests: { type: [String], default: [] },
  },
  { timestamps: true }
);

const teacherProfileSchema = new Schema(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, unique: true },
    employeeId: { type: String, required: true, unique: true, index: true },
    department: { type: String, required: true },
    designation: { type: String, required: true },
    officeLocation: { type: String, default: '' },
  },
  { timestamps: true }
);

const workerProfileSchema = new Schema(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, unique: true },
    workerId: { type: String, required: true, unique: true, index: true },
    assignedArea: { type: String, required: true },
    workCategory: {
      type: String,
      enum: ['canteen', 'library', 'maintenance', 'electricity', 'water', 'cleanliness', 'it', 'general'],
      required: true,
    },
    mobileNumber: { type: String, required: true },
  },
  { timestamps: true }
);

const collegeRecordSchema = new Schema(
  {
    recordType: { type: String, enum: ['student', 'teacher'], required: true, index: true },
    identifier: { type: String, required: true, unique: true },
    secondaryIdentifier: { type: String, default: '' },
    fullName: { type: String, required: true },
    email: { type: String, required: true, lowercase: true },
    department: { type: String, required: true },
    extraInfo: { type: String, default: '' },
  },
  { timestamps: true }
);

const librarySchema = new Schema(
  {
    name: { type: String, required: true },
    building: { type: String, required: true },
    floors: { type: [Number], default: [1, 2] },
    entryQrCode: { type: String, required: true, unique: true },
    reservationTimeoutMinutes: { type: Number, default: 15 },
  },
  { timestamps: true }
);

const librarySeatSchema = new Schema(
  {
    libraryId: { type: Schema.Types.ObjectId, ref: 'Library', required: true },
    seatNumber: { type: String, required: true, unique: true, index: true },
    floor: { type: Number, required: true },
    section: { type: String, required: true },
    hasPowerOutlet: { type: Boolean, default: true },
    status: {
      type: String,
      enum: ['available', 'reserved', 'occupied', 'maintenance'],
      default: 'available',
      index: true,
    },
    currentUserId: { type: String, default: null },
    currentUserName: { type: String, default: null },
    reservedUntil: { type: Date, default: null },
    qrCodeValue: { type: String, required: true },
  },
  { timestamps: true }
);

const librarySessionSchema = new Schema(
  {
    userId: { type: String, required: true, index: true },
    userName: { type: String, required: true },
    seatId: { type: String, default: null },
    seatNumber: { type: String, default: null },
    entryMethod: { type: String, enum: ['entrance_qr', 'seat_qr', 'manual'], default: 'entrance_qr' },
    checkedInAt: { type: Date, default: Date.now },
    checkedOutAt: { type: Date, default: null },
    active: { type: Boolean, default: true, index: true },
  },
  { timestamps: true }
);

const libraryReservationSchema = new Schema(
  {
    userId: { type: String, required: true, index: true },
    seatId: { type: String, required: true, index: true },
    seatNumber: { type: String, required: true },
    expiresAt: { type: Date, required: true },
    status: { type: String, enum: ['active', 'fulfilled', 'expired', 'cancelled'], default: 'active' },
  },
  { timestamps: true }
);

const canteenTableSchema = new Schema(
  {
    tableNumber: { type: String, required: true, unique: true },
    zone: { type: String, required: true },
    capacity: { type: Number, default: 4 },
    qrCodeValue: { type: String, required: true },
    active: { type: Boolean, default: true },
  },
  { timestamps: true }
);

const menuItemSchema = new Schema(
  {
    name: { type: String, required: true },
    description: { type: String, required: true },
    category: { type: String, required: true },
    price: { type: Number, required: true },
    prepMinutes: { type: Number, default: 10 },
    imageUrl: { type: String, default: '' },
    available: { type: Boolean, default: true },
    isVeg: { type: Boolean, default: true },
  },
  { timestamps: true }
);

const foodOrderSchema = new Schema(
  {
    orderCode: { type: String, required: true, unique: true, index: true },
    userId: { type: String, required: true, index: true },
    customerName: { type: String, required: true },
    tableNumber: { type: String, required: true },
    seatLabel: { type: String, default: '' },
    items: [
      {
        menuItemId: String,
        name: String,
        price: Number,
        quantity: Number,
      },
    ],
    totalAmount: { type: Number, required: true },
    paymentMethod: { type: String, enum: ['cash_at_counter', 'campus_wallet_demo'], default: 'cash_at_counter' },
    status: {
      type: String,
      enum: ['Pending', 'Accepted', 'Preparing', 'Ready', 'Delivered', 'Cancelled'],
      default: 'Pending',
      index: true,
    },
    estimatedMinutes: { type: Number, default: 12 },
    notes: { type: String, default: '' },
  },
  { timestamps: true }
);

const lostFoundItemSchema = new Schema(
  {
    reportType: { type: String, enum: ['lost', 'found'], required: true, index: true },
    title: { type: String, required: true },
    description: { type: String, required: true },
    category: { type: String, required: true },
    location: { type: String, required: true },
    imageUrl: { type: String, default: '' },
    reporterId: { type: String, required: true },
    reporterName: { type: String, required: true },
    aiAnalysis: {
      summary: String,
      tags: [String],
      primaryColors: [String],
      suggestedMatches: [String],
    },
    status: { type: String, enum: ['open', 'match_pending', 'resolved', 'archived'], default: 'open' },
    matchedItemId: { type: String, default: null },
    messages: [
      {
        senderId: String,
        senderAlias: String,
        body: String,
        createdAt: { type: Date, default: Date.now },
      },
    ],
  },
  { timestamps: true }
);

const campusEventSchema = new Schema(
  {
    title: { type: String, required: true },
    description: { type: String, required: true },
    aiSummary: { type: String, default: '' },
    category: { type: String, required: true },
    eventDate: { type: String, required: true },
    eventTime: { type: String, required: true },
    venue: { type: String, required: true },
    organizerId: { type: String, required: true },
    organizerName: { type: String, required: true },
    capacity: { type: Number, default: 100 },
    bannerUrl: { type: String, default: '' },
    approvalStatus: { type: String, enum: ['pending', 'approved', 'rejected'], default: 'approved', index: true },
  },
  { timestamps: true }
);

const eventRegistrationSchema = new Schema(
  {
    eventId: { type: String, required: true, index: true },
    userId: { type: String, required: true, index: true },
    userName: { type: String, required: true },
    reminderEnabled: { type: Boolean, default: true },
  },
  { timestamps: true }
);

const marketplaceListingSchema = new Schema(
  {
    title: { type: String, required: true },
    description: { type: String, required: true },
    category: { type: String, enum: ['Textbook', 'Notes', 'Lab Kit', 'Hardware', 'Other'], default: 'Textbook' },
    department: { type: String, required: true },
    price: { type: Number, required: true },
    condition: { type: String, default: 'Good' },
    sellerId: { type: String, required: true },
    sellerName: { type: String, required: true },
    status: { type: String, enum: ['available', 'sold', 'flagged', 'removed'], default: 'available', index: true },
    inquiries: [
      {
        buyerId: String,
        buyerAlias: String,
        message: String,
        createdAt: { type: Date, default: Date.now },
      },
    ],
    reportsCount: { type: Number, default: 0 },
  },
  { timestamps: true }
);

const complaintSchema = new Schema(
  {
    complaintCode: { type: String, required: true, unique: true, index: true },
    title: { type: String, required: true },
    description: { type: String, required: true },
    category: {
      type: String,
      enum: ['Electricity', 'Water', 'Classroom maintenance', 'Cleanliness', 'Internet connectivity', 'Furniture', 'Other campus issues'],
      required: true,
    },
    priority: { type: String, enum: ['Low', 'Medium', 'High', 'Urgent'], default: 'Medium' },
    location: { type: String, required: true },
    imageUrl: { type: String, default: '' },
    reporterId: { type: String, required: true },
    reporterName: { type: String, required: true },
    assignedWorkerId: { type: String, default: null },
    assignedWorkerName: { type: String, default: null },
    status: {
      type: String,
      enum: ['Submitted', 'Assigned', 'In Progress', 'Resolved', 'Rejected'],
      default: 'Submitted',
      index: true,
    },
    resolutionNotes: { type: String, default: '' },
    aiClassificationNote: { type: String, default: '' },
  },
  { timestamps: true }
);

const notificationSchema = new Schema(
  {
    userId: { type: String, required: true, index: true },
    title: { type: String, required: true },
    message: { type: String, required: true },
    type: {
      type: String,
      enum: ['order', 'library', 'event', 'complaint', 'announcement', 'marketplace', 'account'],
      default: 'announcement',
    },
    link: { type: String, default: '' },
    read: { type: Boolean, default: false },
  },
  { timestamps: true }
);

const announcementSchema = new Schema(
  {
    title: { type: String, required: true },
    content: { type: String, required: true },
    aiSummary: { type: String, default: '' },
    department: { type: String, default: 'All Departments' },
    authorId: { type: String, required: true },
    authorName: { type: String, required: true },
    authorRole: { type: String, required: true },
    pinned: { type: Boolean, default: false },
  },
  { timestamps: true }
);

const campusLocationSchema = new Schema(
  {
    name: { type: String, required: true },
    code: { type: String, required: true, unique: true },
    category: {
      type: String,
      enum: ['Classroom', 'Laboratory', 'Department', 'Faculty Office', 'Library', 'Canteen', 'Administration', 'Auditorium'],
      required: true,
    },
    building: { type: String, required: true },
    floor: { type: String, required: true },
    description: { type: String, required: true },
    coordinates: {
      x: { type: Number, required: true },
      y: { type: Number, required: true },
      lat: { type: Number, default: 37.4275 },
      lng: { type: Number, default: -122.1697 },
    },
    hours: { type: String, default: '08:00 AM - 08:00 PM' },
    walkingNotes: { type: String, default: '' },
  },
  { timestamps: true }
);

const aiChatHistorySchema = new Schema(
  {
    userId: { type: String, required: true, index: true },
    messages: [
      {
        role: { type: String, enum: ['user', 'assistant'], required: true },
        content: { type: String, required: true },
        suggestedLinks: [{ label: String, path: String }],
        createdAt: { type: Date, default: Date.now },
      },
    ],
  },
  { timestamps: true }
);

export const UserModel = mongoose.models.User || mongoose.model('User', userSchema);
export const StudentProfileModel = mongoose.models.StudentProfile || mongoose.model('StudentProfile', studentProfileSchema);
export const TeacherProfileModel = mongoose.models.TeacherProfile || mongoose.model('TeacherProfile', teacherProfileSchema);
export const WorkerProfileModel = mongoose.models.WorkerProfile || mongoose.model('WorkerProfile', workerProfileSchema);
export const CollegeRecordModel = mongoose.models.CollegeRecord || mongoose.model('CollegeRecord', collegeRecordSchema);
export const LibraryModel = mongoose.models.Library || mongoose.model('Library', librarySchema);
export const LibrarySeatModel = mongoose.models.LibrarySeat || mongoose.model('LibrarySeat', librarySeatSchema);
export const LibrarySessionModel = mongoose.models.LibrarySession || mongoose.model('LibrarySession', librarySessionSchema);
export const LibraryReservationModel = mongoose.models.LibraryReservation || mongoose.model('LibraryReservation', libraryReservationSchema);
export const CanteenTableModel = mongoose.models.CanteenTable || mongoose.model('CanteenTable', canteenTableSchema);
export const MenuItemModel = mongoose.models.MenuItem || mongoose.model('MenuItem', menuItemSchema);
export const FoodOrderModel = mongoose.models.FoodOrder || mongoose.model('FoodOrder', foodOrderSchema);
export const LostFoundItemModel = mongoose.models.LostFoundItem || mongoose.model('LostFoundItem', lostFoundItemSchema);
export const CampusEventModel = mongoose.models.CampusEvent || mongoose.model('CampusEvent', campusEventSchema);
export const EventRegistrationModel = mongoose.models.EventRegistration || mongoose.model('EventRegistration', eventRegistrationSchema);
export const MarketplaceListingModel = mongoose.models.MarketplaceListing || mongoose.model('MarketplaceListing', marketplaceListingSchema);
export const ComplaintModel = mongoose.models.Complaint || mongoose.model('Complaint', complaintSchema);
export const NotificationModel = mongoose.models.Notification || mongoose.model('Notification', notificationSchema);
export const AnnouncementModel = mongoose.models.Announcement || mongoose.model('Announcement', announcementSchema);
export const CampusLocationModel = mongoose.models.CampusLocation || mongoose.model('CampusLocation', campusLocationSchema);
export const AIChatHistoryModel = mongoose.models.AIChatHistory || mongoose.model('AIChatHistory', aiChatHistorySchema);
