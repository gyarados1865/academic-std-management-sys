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
  /** A head has one, a teacher the ones they teach in, and an admin all of them. */
  departments: Department[];
  courses: { id: Id; name: string; code: string; departmentId: Id }[];
  semesters: { id: Id; name: string; number: number; status: SemesterStatus; openToRequests: boolean; courseId: Id; departmentId: Id; course: { code: string } }[];
  subjects: { id: Id; name: string; code: string; semesterId: Id; teacherId: Id | null; departmentId: Id; /** Whether whoever is signed in teaches it. */ mine: boolean; _count: { enrollments: number } }[];
  teachers: { id: Id; name: string; departmentId: Id }[];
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

/** One subject, course, teacher or department beside the others. Nothing is counted twice. */
export type Group = {
  id: Id;
  code: string | null;
  name: string;
  students: number;
  subjects: number;
  /** Attendance marks taken. */
  marks: number;
  rate: number | null;
  results: number;
  average: number | null;
  passRate: number | null;
};
export type GroupKind = "subjects" | "courses" | "teachers" | "departments";
type Listed = { id: Id; name: string; registrationNumber: string; photoId: string | null; total: number };

export type Analytics = {
  /** Nothing when departments with different minimums are looked at together. */
  minimumAttendance: number | null;
  bucket: "day" | "week" | "month";
  counts: { students: number; teachers: number; classes: number; markedToday: number };
  /** Every class, and how many of its students are marked today. */
  classes: { id: Id; code: string; name: string; teacher: string | null; students: number; marked: number }[];
  /** What the caller can put side by side. Only admins compare departments. */
  compare: Partial<Record<GroupKind, Group[]>>;
  attendance: {
    total: number;
    late: number;
    absent: number;
    rate: number | null;
    previousRate: number | null;
    trend: { date: string; total: number; late: number; absent: number; rate: number }[];
    /** Monday is 1. */
    weekdays: { day: number; total: number; rate: number }[];
    bySubject: SubjectRate[];
    belowMinimum: { total: number; students: (Listed & { rate: number; recent: AttendanceStatus[] })[] };
    /** Students by how many of their classes they attend, best first, and the average result of each group. */
    bands: { from: number; students: number; average: number | null }[];
  };
  results: {
    total: number;
    average: number | null;
    passRate: number | null;
    grades: { grade: Grade; count: number }[];
    bySubject: { id: Id; code: string; name: string; total: number; average: number }[];
    top: (Listed & { average: number })[];
    failing: { total: number; students: (Listed & { average: number; failed: number })[] };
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

type Named = { id: Id; name: string; code: string };
type SemesterOf = { id: Id; name: string; number: number; status: SemesterStatus; course: Named };

/** An account with everything that is kept about it. */
export type AdminUserDetail = AdminUser & {
  students: { id: Id; name: string; registrationNumber: string; photoId: string | null; isActive: boolean; department: Named; semester: SemesterOf | null; _count: { enrollments: number } }[];
  teachers: { id: Id; name: string; employeeId: string; designation: string | null; photoId: string | null; isActive: boolean; department: Named; subjects: Named[] }[];
  request: { status: RequestStatus; createdAt: string; department: Named; semester: SemesterOf | null } | null;
};
/** The account that goes with a student or a teacher. Only admins are told. */
export type RecordAccount = Pick<AdminUser, "id" | "name" | "role" | "approval" | "emailVerified" | "suspendedAt"> | null;

/** A subject with everything around it. */
export type SubjectOf = Named & { creditHours: number; semester: SemesterOf; teacher: { id: Id; name: string } | null };
export type SubjectLine = Named & { creditHours: number; teacher: { id: Id; name: string } | null; _count: { enrollments: number } };
export type SemesterTree = { id: Id; name: string; number: number; status: SemesterStatus; subjects: SubjectLine[]; _count: { students: number } };
export type DepartmentOf = Named & { minimumAttendance: number; head: { name: string } | null };

type Head = Pick<AdminUser, "id" | "name" | "email" | "photoId" | "suspendedAt">;
export type AdminDepartment = {
  id: Id;
  name: string;
  code: string;
  createdAt: string;
  head: Head | null;
  totals: Record<"students" | "teachers" | "courses" | "subjects", number>;
};
/** One department from top to bottom. */
export type AdminDepartmentDetail = AdminDepartment & {
  description: string | null;
  minimumAttendance: number;
  teachers: { id: Id; name: string; email: string | null; employeeId: string; designation: string | null; photoId: string | null; isActive: boolean; _count: { subjects: number } }[];
  courses: (Named & { semesters: SemesterTree[] })[];
  requests: JoinRequest[];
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
