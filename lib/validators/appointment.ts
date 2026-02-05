import { z } from "zod";

export const createAppointmentSchema = z.object({
  serviceId: z.string().uuid(),
  startISO: z.string().datetime(),
  customerName: z.string().min(2).max(60),
  customerPhone: z.string().min(8).max(20),
});

export const patchAppointmentSchema = z.object({
  status: z.enum(["pending", "confirmed", "cancelled", "no_show"]).optional(),
  note: z.string().max(500).optional(),
});
