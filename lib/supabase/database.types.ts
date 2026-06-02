/** Minimal Database type for auth-helpers; extend when you generate types from Supabase. */
export type Database = {
  public: {
    Tables: {
      user_profiles: {
        Row: Record<string, unknown>
        Insert: Record<string, unknown>
        Update: Record<string, unknown>
      }
    }
  }
}
