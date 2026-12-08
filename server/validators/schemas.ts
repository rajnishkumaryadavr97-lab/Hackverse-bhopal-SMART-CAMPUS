import { z } from 'zod';

export const studentRegisterSchema = z
  .object({
    fullName: z.string().trim().min(2, 'Full name is required').max(100),
    enrollmentNumber: z.string().trim().min(3, 'Enrollment number is required').max(40),
    rollNumber: z.string().trim().min(2, 'Roll number is required').max(40),
    department: z.string().trim().min(2, 'Department is required').max(100),
    section: z.string().trim().min(1, 'Section is required').max(20),
    academicYear: z.string().trim().min(2, 'Academic year is required').max(30),
    email: z.string().trim().email('Valid college email is required').toLowerCase(),
    password: z.string().min(8, 'Password must be at least 8 characters').max(128),
    confirmPassword: z.string(),
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: 'Passwords do not match',
    path: ['confirmPassword'],
  });

export const teacherRegisterSchema = z
  .object({
    fullName: z.string().trim().min(2, 'Full name is required').max(100),
    employeeId: z.string().trim().min(3, 'Employee ID is required').max(40),
    department: z.string().trim().min(2, 'Department is required').max(100),
    designation: z.string().trim().min(2, 'Designation is required').max(80),
    email: z.string().trim().email('Valid college email is required').toLowerCase(),
    password: z.string().min(8, 'Password must be at least 8 characters').max(128),
    confirmPassword: z.string(),
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: 'Passwords do not match',
    path: ['confirmPassword'],
  });

export const workerRegisterSchema = z.object({
  fullName: z.string().trim().min(2, 'Full name is required').max(100),
  workerId: z.string().trim().min(3, 'Worker ID is required').max(40),
  assignedArea: z.string().trim().min(2, 'Assigned area or department is required').max(100),
  workCategory: z.enum(['canteen', 'library', 'maintenance', 'electricity', 'water', 'cleanliness', 'it', 'general']),
  mobileNumber: z.string().trim().min(8, 'Valid mobile number is required').max(20),
  email: z.string().trim().email('Valid email is required').toLowerCase(),
  password: z.string().min(8, 'Password must be at least 8 characters').max(128),
});

export const loginSchema = z.object({
  email: z.string().trim().email('Valid email is required').toLowerCase(),
  password: z.string().min(1, 'Password is required'),
});

export const adminProvisionSchema = z.object({
  fullName: z.string().trim().min(2).max(100),
  email: z.string().trim().email().toLowerCase(),
  password: z.string().min(8, 'Password must be at least 8 characters').max(128),
  passcode: z.string().optional().default(''),
});

export const createOrderSchema = z.object({
  tableNumber: z.string().trim().min(1, 'Table number is required').max(20),
  seatLabel: z.string().trim().max(20).optional().default(''),
  paymentMethod: z.enum(['cash_at_counter', 'campus_wallet_demo']).optional().default('cash_at_counter'),
  notes: z.string().trim().max(240).optional().default(''),
  items: z
    .array(
      z.object({
        menuItemId: z.string().min(1),
        quantity: z.number().int().min(1).max(20),
      })
    )
    .min(1, 'Select at least one menu item'),
});

export const createComplaintSchema = z.object({
  title: z.string().trim().min(4, 'Complaint title is required').max(140),
  description: z.string().trim().min(8, 'Please describe the issue clearly').max(1000),
  category: z
    .enum([
      'Electricity',
      'Water',
      'Classroom maintenance',
      'Cleanliness',
      'Internet connectivity',
      'Furniture',
      'Other campus issues',
    ])
    .optional(),
  location: z.string().trim().min(2, 'Location is required').max(120),
});

export const createEventSchema = z.object({
  title: z.string().trim().min(4).max(140),
  description: z.string().trim().min(10).max(2000),
  category: z.string().trim().min(2).max(60),
  eventDate: z.string().trim().min(4).max(30),
  eventTime: z.string().trim().min(2).max(60),
  venue: z.string().trim().min(2).max(120),
  capacity: z.coerce.number().int().min(5).max(5000).default(100),
});

export const createListingSchema = z.object({
  title: z.string().trim().min(3).max(120),
  description: z.string().trim().min(8).max(800),
  category: z.enum(['Textbook', 'Notes', 'Lab Kit', 'Hardware', 'Other']),
  department: z.string().trim().min(2).max(100),
  price: z.coerce.number().min(0).max(100000),
  condition: z.string().trim().min(2).max(40),
});

export const createAnnouncementSchema = z.object({
  title: z.string().trim().min(4).max(160),
  content: z.string().trim().min(10).max(3000),
  department: z.string().trim().min(2).max(100).default('All Departments'),
  pinned: z.boolean().optional().default(false),
});
