export type Id = string;
export type AttendanceStatus = "PRESENT" | "ABSENT" | "LATE";
export type Grade = "A_PLUS" | "A" | "B_PLUS" | "B" | "C_PLUS" | "C" | "D" | "F";

/** A record from any list. Each page reads the fields its own columns need. */
export type Row = { id: Id } & Record<string, any>;

export type Page<T> = {
  data: T[];
  pagination: { page: number; limit: number; total: number; totalPages: number };
};

export type Options = {
  departments: { id: Id; name: string; code: string }[];
  courses: { id: Id; name: string; code: string; departmentId: Id }[];
  semesters: { id: Id; name: string; number: number; status: string; courseId: Id; course: { code: string } }[];
  subjects: { id: Id; name: string; code: string; semesterId: Id; openToRequests: boolean; _count: { enrollments: number } }[];
  teachers: { id: Id; name: string }[];
};

type SubjectHeader = { id: Id; name: string; code: string; semester: { name: string } };

export type RegisterStudent = {
  id: Id;
  name: string;
  registrationNumber: string;
  photoId?: string | null;
  marks: Record<string, AttendanceStatus>;
  attended: number;
  classes: number;
};
export type Register = { subject: SubjectHeader; date: string; days: string[]; students: RegisterStudent[] };

export type Marksheet = {
  subject: SubjectHeader;
  totalMarks: number;
  students: {
    id: Id;
    name: string;
    registrationNumber: string;
    photoId?: string | null;
    result: { marks: number; totalMarks: number; grade: Grade; remarks: string | null } | null;
  }[];
};

export type SubjectRate = { id: Id; code: string; name: string; total: number; rate: number };

export type Analytics = {
  minimumAttendance: number;
  bucket: "day" | "week" | "month";
  counts: { students: number; departments: number; classes: number; markedToday: number };
  /** Every class, and how many of its students are marked today. */
  classes: { id: Id; code: string; name: string; students: number; marked: number }[];
  attendance: {
    total: number;
    late: number;
    absent: number;
    rate: number | null;
    previousRate: number | null;
    trend: { date: string; total: number; rate: number }[];
    bySubject: SubjectRate[];
    belowMinimum: {
      total: number;
      students: { id: Id; name: string; registrationNumber: string; photoId: string | null; total: number; rate: number; recent: AttendanceStatus[] }[];
    };
  };
  results: {
    total: number;
    average: number | null;
    passRate: number | null;
    grades: { grade: Grade; count: number }[];
    bySubject: { id: Id; code: string; name: string; total: number; average: number }[];
  };
};

export type Portal = "student" | "teacher" | "admin";

export type Approval = "PENDING" | "APPROVED" | "DISAPPROVED";

export type Notification = { id: Id; kind: string; title: string; body: string | null; link: string; readAt: string | null; createdAt: string };
export type Notifications = { items: Notification[]; unread: number };

// --- The student portal

export type ClassInfo = { id: Id; code: string; name: string; teacher: string; semester: string; course: string };
export type StudentClass = ClassInfo & {
  status: "ENROLLED" | "DROPPED" | "COMPLETED" | null;
  minimumAttendance: number;
  attendance: { present: number; late: number; absent: number };
  result: { marks: number; totalMarks: number; grade: Grade; remarks: string | null; updatedAt: string } | null;
};
export type ClassDay = { id: Id; date: string; status: AttendanceStatus; subjectId: Id; code: string; subject: string };
export type StudentHome = {
  records: { id: Id; name: string; registrationNumber: string; photoId: string | null; phone: string | null; address: string | null; department: string; keptBy: string }[];
  classes: StudentClass[];
  /** Newest first. */
  days: ClassDay[];
};
/** A class whose teacher takes requests. */
export type OpenClass = ClassInfo & { standing: "ENROLLED" | "PENDING" | "DECLINED" | null; requestId: Id | null; isNew: boolean };

/** What a teacher sees when a student asks to join. */
export type JoinRequest = {
  id: Id;
  status: "PENDING" | "DECLINED";
  registrationNumber: string | null;
  createdAt: string;
  user: { name: string; email: string };
  subject: { id: Id; code: string; name: string };
  match: { kind: "email" | "link" | "clash" | "new"; student: { id: Id; name: string; registrationNumber: string } | null };
};

// --- The admin portal

export type AdminOverview = {
  /** Accounts in use, without the ones that are waiting, suspended or turned down. */
  people: Record<Portal, number>;
  totals: Record<"newUsers" | "activeUsers" | "suspended" | "waiting" | "classes" | "attendances" | "results" | "requests", number>;
  /** Longest wait first. */
  waiting: Account[];
  newest: Account[];
};
export type Account = Pick<AdminUser, "id" | "name" | "email" | "photoId" | "role" | "approval" | "emailVerified" | "suspendedAt" | "createdAt">;

export type AdminUser = {
  id: Id;
  name: string;
  email: string;
  emailVerified: boolean;
  photoId: string | null;
  role: Portal;
  approval: Approval;
  suspendedAt: string | null;
  createdAt: string;
  lastSeenAt: string | null;
  records: { students: number; subjects: number; attendances: number; results: number };
  activities?: ActivityEvent[];
};

export type ActivityEvent = {
  id: Id;
  action: string;
  resource: string | null;
  count: number;
  createdAt: string;
  user?: { id: Id; name: string; email: string } | null;
};

export type AdminActivity = {
  days: number;
  totals: { users: number; newUsers: number; suspended: number; activeUsers: number };
  daily: { date: string; active: number; signUps: number }[];
  actions: { action: string; resource: string | null; count: number }[];
  recent: ActivityEvent[];
};
