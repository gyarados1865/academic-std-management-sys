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
  /** Only a teacher can have more than one. */
  departments: Department[];
  courses: { id: Id; name: string; code: string }[];
  semesters: { id: Id; name: string; number: number; status: SemesterStatus; openToRequests: boolean; courseId: Id; course: { code: string } }[];
  subjects: { id: Id; name: string; code: string; semesterId: Id; teacherId: Id | null; /** Whether whoever is signed in teaches it. */ mine: boolean; _count: { enrollments: number } }[];
  teachers: { id: Id; name: string }[];
};
export type SemesterStatus = "UPCOMING" | "ACTIVE" | "COMPLETED";

export type Department = { id: Id; name: string; code: string; description: string | null; minimumAttendance: number };
/** The head's own department, with how much is in it. */
export type OwnDepartment = Department & { _count: Record<"teachers" | "students" | "courses" | "semesters" | "subjects" | "joinRequests", number> };

type SubjectHeader = { id: Id; name: string; code: string; semester: { name: string; course: { code: string } }; teacher: { name: string } | null; minimumAttendance: number };

export type RegisterStudent = {
  id: Id;
  name: string;
  registrationNumber: string;
  photoId?: string | null;
  marks: Record<string, AttendanceStatus>;
  attended: number;
  classes: number;
};
export type Register = { subject: SubjectHeader; /** Only the one who teaches a subject marks it. */ canMark: boolean; date: string; days: string[]; students: RegisterStudent[] };

export type Marksheet = {
  subject: SubjectHeader;
  canMark: boolean;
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
  counts: { students: number; teachers: number; classes: number; markedToday: number };
  /** Every class, and how many of its students are marked today. */
  classes: { id: Id; code: string; name: string; teacher: string | null; students: number; marked: number }[];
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

export type Portal = "student" | "teacher" | "hod" | "admin";

export type Approval = "PENDING" | "APPROVED" | "DISAPPROVED";

export type Notification = { id: Id; kind: string; title: string; body: string | null; link: string; readAt: string | null; createdAt: string };
export type Notifications = { items: Notification[]; unread: number };

// --- The student portal

export type StudentClass = {
  id: Id;
  code: string;
  name: string;
  creditHours: number;
  teacher: string | null;
  semesterId: Id;
  semester: string;
  course: string;
  status: "ENROLLED" | "DROPPED" | "COMPLETED" | null;
  minimumAttendance: number;
  attendance: { present: number; late: number; absent: number };
  result: { marks: number; totalMarks: number; grade: Grade; remarks: string | null; updatedAt: string } | null;
};
export type ClassDay = { id: Id; date: string; status: AttendanceStatus; subjectId: Id; code: string; subject: string };
export type StudentHome = {
  records: {
    id: Id;
    name: string;
    registrationNumber: string;
    photoId: string | null;
    phone: string | null;
    address: string | null;
    department: string;
    head: string | null;
    semester: { id: Id; name: string; status: SemesterStatus; course: { name: string; code: string } } | null;
  }[];
  classes: StudentClass[];
  /** Newest first. */
  days: ClassDay[];
};

/** A department that enrolls students, down to who teaches what. */
export type Programme = {
  id: Id;
  name: string;
  code: string;
  description: string | null;
  head: string;
  /** This student already has a record here, so nothing more is asked. */
  known: boolean;
  courses: { id: Id; name: string; code: string; durationYears: number; semesters: OpenSemester[] }[];
};
export type OpenSemester = {
  id: Id;
  name: string;
  number: number;
  status: SemesterStatus;
  subjects: { id: Id; name: string; code: string; creditHours: number; teacher: string | null }[];
};

type RequestStatus = "PENDING" | "DECLINED";
type RequestSemester = { id: Id; name: string; number: number; status: SemesterStatus; course: { id: Id; name: string; code: string } };

/** The one request a student or a teacher can have. Without a semester it is a teacher's. */
export type OwnRequest = { id: Id; status: RequestStatus; createdAt: string; department: { id: Id; name: string; code: string }; semester: RequestSemester | null };

/** What the head of department decides about. */
export type JoinRequest = {
  id: Id;
  kind: "student" | "teacher";
  status: RequestStatus;
  createdAt: string;
  user: { name: string; email: string };
  semester: RequestSemester | null;
  /** Their record in the department, if there is one already. */
  record: { id: Id; name: string; number: string; semester: string | null } | null;
  suggestedNumber: string | null;
};

// --- The teacher portal

export type TeacherRecord = {
  id: Id;
  name: string;
  employeeId: string;
  designation: string | null;
  phone: string | null;
  address: string | null;
  photoId: string | null;
  isActive: boolean;
  department: { id: Id; name: string; code: string; head: string | null };
};
export type TeacherHome = { records: TeacherRecord[]; request: OwnRequest | null };
export type OpenDepartment = { id: Id; name: string; code: string; description: string | null; head: string };

// --- The admin portal

export type AdminOverview = {
  /** Accounts in use, without the ones that are waiting, suspended or turned down. */
  people: Record<Portal, number>;
  totals: Record<"newUsers" | "activeUsers" | "suspended" | "waiting" | "departments" | "headless" | "classes" | "attendances" | "results" | "requests", number>;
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
  /** The one a head of department runs. */
  department: { id: Id; name: string; code: string } | null;
  activities?: ActivityEvent[];
};

type Head = Pick<AdminUser, "id" | "name" | "email" | "photoId" | "suspendedAt">;
export type AdminDepartment = {
  id: Id;
  name: string;
  code: string;
  createdAt: string;
  head: Head | null;
  totals: Record<"students" | "teachers" | "courses" | "subjects", number>;
};
/** An approved teacher, who can be made the head of a department. */
export type Candidate = Head & { departmentIds: Id[] };
export type AdminDepartments = { departments: AdminDepartment[]; teachers: Candidate[] };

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
