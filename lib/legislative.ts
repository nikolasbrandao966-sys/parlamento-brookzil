import { all, get, run, transaction } from "./db";
import {
  HOME_HOUSES,
  HOUSE_INFO,
  POSITION_INFO,
  POSITIONS,
  ROLE_INFO,
  TYPE_INFO,
} from "@/lib/constants";
import type {
  CandidateRow,
  ElectionRow,
  House,
  MemberRow,
  ProposalCore,
  ProposalRow,
  ProposalType,
  Role,
  Tally,
  VoteRow,
} from "@/lib/types";

// ... placeholder