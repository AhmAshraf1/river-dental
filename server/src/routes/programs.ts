import { Router } from "express";
import { supabase } from "../lib/supabase";

export const programsRouter = Router();

// GET /programs
programsRouter.get("/", async (_req, res) => {
  const { data, error } = await supabase
    .from("programs")
    .select(`
      *,
      destinations (
        id,
        city,
        country,
        flag
      )
    `)
    .eq("is_active", true)
    .order("price");

  if (error) {
    res.status(500).json({ error: error.message });
    return;
  }

  res.json(data);
});

// GET /programs/:id
programsRouter.get("/:id", async (req, res) => {
  const { data, error } = await supabase
    .from("programs")
    .select(`
      *,
      destinations (
        id,
        city,
        country,
        flag,
        image_url
      )
    `)
    .eq("id", req.params.id)
    .single();

  if (error || !data) {
    res.status(404).json({ error: "Program not found" });
    return;
  }

  res.json(data);
});