import { DevelopmentCandidateDetailDataSource } from "./candidateDetailDataSource";
import { developmentCandidateFixtures } from "./developmentCandidateFixtures";

export const developmentCandidateDetailDataSource =
  new DevelopmentCandidateDetailDataSource(developmentCandidateFixtures);
