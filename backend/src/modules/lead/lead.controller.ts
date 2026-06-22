import { Request, Response } from "express";

import { asyncHandler } from "../../utils/async-handler";
import { ApiResponse } from "../../utils/api-response";

import { LeadService } from "./lead.service";
import { AppError } from "../../utils/app-error";
import csv from "csv-parser";
import { Readable } from "stream";
import { Parser } from "json2csv";

export class LeadController {

  private leadService =
    new LeadService();

  createLead = asyncHandler(
    async (
      req: Request,
      res: Response
    ) => {

      const lead =
        await this.leadService.createLead(
          req.user.organizationId,
          req.body
        );

      return ApiResponse.success(
        res,
        lead,
        201
      );
    }
  );

  getLeads = asyncHandler(
    async (
        req: Request,
        res: Response
    ) => {

        const result =
        await this.leadService.getLeads(
            req.user.organizationId,
            req.query
        );

        return res.status(200).json({
        success: true,
        data: result,
        });
    }
    );

    getLeadById = asyncHandler(
      async (
        req: Request,
        res: Response
      ) => {

        const lead =
          await this.leadService.getLeadById(
            req.user.organizationId,
            req.params.id as string
          );

        return res.status(200).json({
          success: true,
          data: lead,
        });
      }
    );

    assignLead = asyncHandler(
    async (
      req: Request,
      res: Response
    ) => {

      const lead =
        await this.leadService.assignLead(
          req.user.organizationId,
          req.params.id as string,
          req.body.assignedToId
        );

      return res.status(200).json({
        success: true,
        data: lead,
      });
    }
  );

  updateLeadStatus = asyncHandler(
    async (
      req: Request,
      res: Response
    ) => {

      const lead =
        await this.leadService.updateLeadStatus(
          req.user.organizationId,
          req.params.id as string,
          req.body.status
        );

      return res.status(200).json({
        success: true,
        data: lead,
      });
    }
  );

  getLeadActivities = asyncHandler(
    async (
      req: Request,
      res: Response
    ) => {

      const activities =
        await this.leadService.getLeadActivities(
          req.user.organizationId,
          req.params.id as string
        );

      return res.status(200).json({
        success: true,
        data: activities,
      });
    }
  );

  createLeadNote = asyncHandler(
    async (
      req: Request,
      res: Response
    ) => {

      const note =
        await this.leadService.createLeadNote(
          req.user.organizationId,
          req.params.id as string,
          req.user.userId,
          req.body.note
        );

      return res.status(201).json({
        success: true,
        data: note,
      });
    }
  );

  getLeadNotes = asyncHandler(
    async (
      req: Request,
      res: Response
    ) => {

      const notes =
        await this.leadService.getLeadNotes(
          req.user.organizationId,
          req.params.id as string
        );

      return res.status(200).json({
        success: true,
        data: notes,
      });
    }
  );

  importLeads = asyncHandler(
    async (req, res) => {
      if (!req.file) {
        throw new AppError(
          "CSV file is required",
          400
        );
      }

      const results: any[] = [];

      const stream = Readable.from(
        req.file.buffer
      );

      await new Promise<void>(
        (resolve, reject) => {
          stream
            .pipe(csv())
            .on("data", (data) => {
              results.push(data);
            })
            .on("end", () => resolve())
            .on("error", reject);
        }
      );

      const response =
        await this.leadService.importLeads(
          req.user.organizationId,
          results
        );

      return res.status(200).json({
        success: true,
        data: response,
      });
    }
  );

  exportLeads = asyncHandler(
    async (req, res) => {
      const leads =
        await this.leadService.exportLeads(
          req.user.organizationId
        );

      const parser =
        new Parser();

      const csv =
        parser.parse(leads);

      res.header(
        "Content-Type",
        "text/csv"
      );

      res.attachment(
        "leads.csv"
      );

      return res.send(csv);
    }
  );

  updateLeadStage = asyncHandler(
    async (req, res) => {
      const lead =
        await this.leadService.updateLeadStage(
          req.user.organizationId,
          req.params.id as string,
          req.body.stage
        );

      res.status(200).json({
        success: true,
        data: lead,
      });
    }
  );

  getPipeline = asyncHandler(
    async (req, res) => {
      const pipeline =
        await this.leadService.getPipeline(
          req.user.organizationId
        );

      res.json({
        success: true,
        data: pipeline,
      });
    }
  );

}