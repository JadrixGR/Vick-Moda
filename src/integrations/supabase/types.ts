export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[];

export type Database = {
  // Allows to automatically instantiate createClient with right options
  // instead of createClient<Database, { PostgrestVersion: 'XX' }>(URL, KEY)
  __InternalSupabase: {
    PostgrestVersion: "14.15";
  };
  public: {
    Tables: {
      categories: {
        Row: {
          created_at: string;
          id: string;
          name: string;
          slug: string;
          sort_order: number;
        };
        Insert: {
          created_at?: string;
          id?: string;
          name: string;
          slug: string;
          sort_order?: number;
        };
        Update: {
          created_at?: string;
          id?: string;
          name?: string;
          slug?: string;
          sort_order?: number;
        };
        Relationships: [];
      };
      delivery_zones: {
        Row: {
          active: boolean;
          center_lat: number;
          center_lng: number;
          created_at: string;
          id: string;
          name: string;
          price_cents: number;
          radius_km: number;
          sort_order: number;
          updated_at: string;
        };
        Insert: {
          active?: boolean;
          center_lat: number;
          center_lng: number;
          created_at?: string;
          id?: string;
          name: string;
          price_cents?: number;
          radius_km?: number;
          sort_order?: number;
          updated_at?: string;
        };
        Update: {
          active?: boolean;
          center_lat?: number;
          center_lng?: number;
          created_at?: string;
          id?: string;
          name?: string;
          price_cents?: number;
          radius_km?: number;
          sort_order?: number;
          updated_at?: string;
        };
        Relationships: [];
      };
      order_items: {
        Row: {
          color: string;
          id: string;
          image: string;
          name: string;
          order_id: string;
          product_id: string | null;
          quantity: number;
          size: string;
          unit_price_cents: number;
          unit_cost_cents: number;
        };
        Insert: {
          color?: string;
          id?: string;
          image?: string;
          name: string;
          order_id: string;
          product_id?: string | null;
          quantity: number;
          size?: string;
          unit_price_cents: number;
          unit_cost_cents?: number;
        };
        Update: {
          color?: string;
          id?: string;
          image?: string;
          name?: string;
          order_id?: string;
          product_id?: string | null;
          quantity?: number;
          size?: string;
          unit_price_cents?: number;
          unit_cost_cents?: number;
        };
        Relationships: [
          {
            foreignKeyName: "order_items_order_id_fkey";
            columns: ["order_id"];
            isOneToOne: false;
            referencedRelation: "orders";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "order_items_product_id_fkey";
            columns: ["product_id"];
            isOneToOne: false;
            referencedRelation: "products";
            referencedColumns: ["id"];
          },
        ];
      };
      orders: {
        Row: {
          address_line: string;
          address_reference: string;
          created_at: string;
          customer_name: string;
          distance_km: number | null;
          district: string;
          email: string;
          id: string;
          lat: number;
          lng: number;
          order_number: number;
          payment_status: string;
          payment_provider: string;
          provider_payment_id: string | null;
          provider_preference_id: string | null;
          phone: string;
          shipping_cents: number;
          shipping_zone: string;
          status: string;
          stock_deducted_at: string | null;
          subtotal_cents: number;
          total_cents: number;
          updated_at: string;
          user_id: string | null;
        };
        Insert: {
          address_line: string;
          address_reference?: string;
          created_at?: string;
          customer_name: string;
          distance_km?: number | null;
          district?: string;
          email: string;
          id?: string;
          lat: number;
          lng: number;
          order_number?: number;
          payment_status?: string;
          payment_provider?: string;
          provider_payment_id?: string | null;
          provider_preference_id?: string | null;
          phone: string;
          shipping_cents: number;
          shipping_zone?: string;
          status?: string;
          stock_deducted_at?: string | null;
          subtotal_cents: number;
          total_cents: number;
          updated_at?: string;
          user_id?: string | null;
        };
        Update: {
          address_line?: string;
          address_reference?: string;
          created_at?: string;
          customer_name?: string;
          distance_km?: number | null;
          district?: string;
          email?: string;
          id?: string;
          lat?: number;
          lng?: number;
          order_number?: number;
          payment_status?: string;
          payment_provider?: string;
          provider_payment_id?: string | null;
          provider_preference_id?: string | null;
          phone?: string;
          shipping_cents?: number;
          shipping_zone?: string;
          status?: string;
          stock_deducted_at?: string | null;
          subtotal_cents?: number;
          total_cents?: number;
          updated_at?: string;
          user_id?: string | null;
        };
        Relationships: [];
      };
      products: {
        Row: {
          active: boolean;
          brand: string;
          category_id: string | null;
          colors: string[];
          compare_at_cents: number | null;
          cost_cents: number;
          created_at: string;
          description: string;
          featured: boolean;
          id: string;
          images: string[];
          name: string;
          price_cents: number;
          sizes: string[];
          slug: string;
          stock: number;
          updated_at: string;
        };
        Insert: {
          active?: boolean;
          brand?: string;
          category_id?: string | null;
          colors?: string[];
          compare_at_cents?: number | null;
          cost_cents?: number;
          created_at?: string;
          description?: string;
          featured?: boolean;
          id?: string;
          images?: string[];
          name: string;
          price_cents: number;
          sizes?: string[];
          slug: string;
          stock?: number;
          updated_at?: string;
        };
        Update: {
          active?: boolean;
          brand?: string;
          category_id?: string | null;
          colors?: string[];
          compare_at_cents?: number | null;
          cost_cents?: number;
          created_at?: string;
          description?: string;
          featured?: boolean;
          id?: string;
          images?: string[];
          name?: string;
          price_cents?: number;
          sizes?: string[];
          slug?: string;
          stock?: number;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "products_category_id_fkey";
            columns: ["category_id"];
            isOneToOne: false;
            referencedRelation: "categories";
            referencedColumns: ["id"];
          },
        ];
      };
      profiles: {
        Row: {
          created_at: string;
          email: string;
          full_name: string;
          id: string;
          phone: string;
          updated_at: string;
        };
        Insert: {
          created_at?: string;
          email?: string;
          full_name?: string;
          id: string;
          phone?: string;
          updated_at?: string;
        };
        Update: {
          created_at?: string;
          email?: string;
          full_name?: string;
          id?: string;
          phone?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      store_settings: {
        Row: {
          delivery_area: string;
          free_shipping_threshold_cents: number;
          id: boolean;
          max_km: number;
          min_shipping_cents: number;
          per_km_cents: number;
          shipping_cents: number;
          shipping_mode: string;
          store_lat: number;
          store_lng: number;
          updated_at: string;
        };
        Insert: {
          delivery_area?: string;
          free_shipping_threshold_cents?: number;
          id?: boolean;
          max_km?: number;
          min_shipping_cents?: number;
          per_km_cents?: number;
          shipping_cents?: number;
          shipping_mode?: string;
          store_lat?: number;
          store_lng?: number;
          updated_at?: string;
        };
        Update: {
          delivery_area?: string;
          free_shipping_threshold_cents?: number;
          id?: boolean;
          max_km?: number;
          min_shipping_cents?: number;
          per_km_cents?: number;
          shipping_cents?: number;
          shipping_mode?: string;
          store_lat?: number;
          store_lng?: number;
          updated_at?: string;
        };
        Relationships: [];
      };
      user_roles: {
        Row: {
          created_at: string;
          id: string;
          role: Database["public"]["Enums"]["app_role"];
          user_id: string;
        };
        Insert: {
          created_at?: string;
          id?: string;
          role: Database["public"]["Enums"]["app_role"];
          user_id: string;
        };
        Update: {
          created_at?: string;
          id?: string;
          role?: Database["public"]["Enums"]["app_role"];
          user_id?: string;
        };
        Relationships: [];
      };
    };
    Views: {
      [_ in never]: never;
    };
    Functions: {
      confirm_paid_order: {
        Args: {
          _order_id: string;
          _payment_id: string;
        };
        Returns: undefined;
      };
      has_role: {
        Args: {
          _role: Database["public"]["Enums"]["app_role"];
          _user_id: string;
        };
        Returns: boolean;
      };
    };
    Enums: {
      app_role: "admin" | "user";
    };
    CompositeTypes: {
      [_ in never]: never;
    };
  };
};

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">;

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">];

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R;
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] & DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R;
      }
      ? R
      : never
    : never;

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    keyof DefaultSchema["Tables"] | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I;
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I;
      }
      ? I
      : never
    : never;

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    keyof DefaultSchema["Tables"] | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U;
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U;
      }
      ? U
      : never
    : never;

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    keyof DefaultSchema["Enums"] | { schema: keyof DatabaseWithoutInternals },
  EnumName extends (DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never) = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never;

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    keyof DefaultSchema["CompositeTypes"] | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never) = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never;

export const Constants = {
  public: {
    Enums: {
      app_role: ["admin", "user"],
    },
  },
} as const;
