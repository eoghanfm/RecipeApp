export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[];

export interface RecipeIngredient {
  name: string;
  amount: string;
  unit: string;
  checked?: boolean;
}

export interface RecipeStep {
  order: number;
  instruction: string;
  timer_seconds?: number;
}

export interface Database {
  public: {
    Tables: {
      recipes: {
        Row: {
          id: string;
          user_id: string;
          title: string;
          description: string | null;
          cover_image_url: string | null;
          ingredients: Json;
          steps: Json;
          is_public: boolean;
          share_slug: string | null;
          forked_from_id: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          user_id: string;
          title: string;
          description?: string | null;
          cover_image_url?: string | null;
          ingredients?: Json;
          steps?: Json;
          is_public?: boolean;
          share_slug?: string | null;
          forked_from_id?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          user_id?: string;
          title?: string;
          description?: string | null;
          cover_image_url?: string | null;
          ingredients?: Json;
          steps?: Json;
          is_public?: boolean;
          share_slug?: string | null;
          forked_from_id?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "recipes_forked_from_id_fkey";
            columns: ["forked_from_id"];
            isOneToOne: false;
            referencedRelation: "recipes";
            referencedColumns: ["id"];
          },
        ];
      };
      meal_logs: {
        Row: {
          id: string;
          recipe_id: string;
          user_id: string;
          photo_url: string;
          notes: string | null;
          cooked_at: string;
        };
        Insert: {
          id?: string;
          recipe_id: string;
          user_id: string;
          photo_url: string;
          notes?: string | null;
          cooked_at?: string;
        };
        Update: {
          id?: string;
          recipe_id?: string;
          user_id?: string;
          photo_url?: string;
          notes?: string | null;
          cooked_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "meal_logs_recipe_id_fkey";
            columns: ["recipe_id"];
            isOneToOne: false;
            referencedRelation: "recipes";
            referencedColumns: ["id"];
          },
        ];
      };
      shopping_items: {
        Row: {
          id: string;
          user_id: string;
          name: string;
          amount: string | null;
          checked: boolean;
          recipe_id: string | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          user_id: string;
          name: string;
          amount?: string | null;
          checked?: boolean;
          recipe_id?: string | null;
          created_at?: string;
        };
        Update: {
          id?: string;
          user_id?: string;
          name?: string;
          amount?: string | null;
          checked?: boolean;
          recipe_id?: string | null;
          created_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "shopping_items_recipe_id_fkey";
            columns: ["recipe_id"];
            isOneToOne: false;
            referencedRelation: "recipes";
            referencedColumns: ["id"];
          },
        ];
      };
      staples: {
        Row: {
          id: string;
          user_id: string;
          name: string;
          created_at: string;
        };
        Insert: {
          id?: string;
          user_id: string;
          name: string;
          created_at?: string;
        };
        Update: {
          id?: string;
          user_id?: string;
          name?: string;
          created_at?: string;
        };
        Relationships: [];
      };
    };
    Views: {
      [_ in never]: never;
    };
    Functions: {
      [_ in never]: never;
    };
    Enums: {
      [_ in never]: never;
    };
    CompositeTypes: {
      [_ in never]: never;
    };
  };
}

export type RecipeRow = Database["public"]["Tables"]["recipes"]["Row"];
export type MealLogRow = Database["public"]["Tables"]["meal_logs"]["Row"];
export type ShoppingItemRow =
  Database["public"]["Tables"]["shopping_items"]["Row"];
export type StapleRow = Database["public"]["Tables"]["staples"]["Row"];
