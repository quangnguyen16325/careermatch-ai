import { DevelopmentFixtureApplicantDataSource } from "./applicantDataSource";
import { developmentApplicantFixtures } from "./mockApplicantFixtures";

export const developmentApplicantDataSource =
  new DevelopmentFixtureApplicantDataSource(developmentApplicantFixtures);
