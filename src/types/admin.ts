export type AdminAssignment = {
  id: number;
  name: string;
  email: string;
  sports: string[];
  assignedDate: string;
  status: "Active" | "Inactive";
};
