import { Router } from "express";
import { supabase } from "../lib/supabase";

export const destinationsRouter = Router();

// GET /destinations
destinationsRouter.get("/", async (_req, res) => {
  const { data, error } = await supabase
    .from("destinations")
    .select("*")
    .eq("is_active", true)
    .order("country");

  if (error) {
    res.status(500).json({ error: error.message });
    return;
  }

  res.json(data);
});