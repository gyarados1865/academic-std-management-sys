import type { AdminDepartment, Candidate } from "./types";

/** Who can run a department: the teachers who already work there, then everyone else. */
export const headChoices = (department: Pick<AdminDepartment, "id"> | null, teachers: Candidate[]) => {
  const worksHere = ({ departmentIds }: Candidate) => department !== null && departmentIds.includes(department.id);
  return { here: teachers.filter(worksHere), others: teachers.filter((teacher) => !worksHere(teacher)) };
};

export const headWords = {
  does: "The head is a teacher who also runs the department: its courses, semesters, subjects, teachers and students. They keep the same email and password.",
  nobody: "There is no approved teacher to choose yet. Leave it open for now, and come back once a teacher's account is approved.",
  replaces: (name: string) => `${name} becomes a teacher again`,
};
