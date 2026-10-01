export type SportRegistrationRecord = {
  id: number;
  indexNumber: string;
  name: string;
  email: string;
  mobile: string;
  registeredDate: string;
  status: "Active" | "Cancelled";
};

export type SystemRegistration = {
  id: number;
  indexNumber: string;
  name: string;
  email: string;
  mobile: string;
  sport: string;
  registeredDate: string;
  status: "Active" | "Cancelled";
};
