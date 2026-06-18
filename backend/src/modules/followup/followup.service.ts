import { prisma } from "../../config/prisma";
import { AppError } from "../../utils/app-error";

import {
  CreateFollowUpInput,
} from "./followup.types";

export class FollowUpService {

  async createFollowUp(
    organizationId: string,
    leadId: string,
    userId: string,
    data: CreateFollowUpInput
  ) {

  }

  async getLeadFollowUps(
    organizationId: string,
    leadId: string
  ) {

  }

  async updateFollowUpStatus(
    organizationId: string,
    followUpId: string,
    status: any
  ) {

  }

}