import { Router } from "express";
import { supabase } from "../lib/supabase";

export const healthRouter = Router();

healthRouter.get("/", async (_req, res) => {
  try {
    // Ping the DB — if this works, Supabase connection is good
    const { error } = await supabase.from("users").select("id").limit(1);

    if (error) throw error;

    res.json({
      status: "ok",
      timestamp: new Date().toISOString(),
      database: "connected",
      environment: process.env.NODE_ENV ?? "development",
    });
  } catch (err) {
    res.status(500).json({
      status: "error",
      database: "disconnected",
      message: err instanceof Error ? err.message : "Unknown error",
    });
  }
});