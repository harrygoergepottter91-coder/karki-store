import { createClient } from "./supabase/client";

// For old code that does: import { supabase } from "@/lib/supabase"
export const supabase = createClient();

// For new code that does: import { createClient } from "@/lib/supabase"
export { createClient };