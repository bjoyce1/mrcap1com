export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type Database = {
  // Allows to automatically instantiate createClient with right options
  // instead of createClient<Database, { PostgrestVersion: 'XX' }>(URL, KEY)
  __InternalSupabase: {
    PostgrestVersion: "13.0.5"
  }
  public: {
    Tables: {
      albums: {
        Row: {
          artist: string
          cover_art_url: string | null
          created_at: string
          credits: string | null
          description: string | null
          id: string
          is_public: boolean
          price_cents: number
          release_year: number
          slug: string
          title: string
          track_count: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          artist?: string
          cover_art_url?: string | null
          created_at?: string
          credits?: string | null
          description?: string | null
          id?: string
          is_public?: boolean
          price_cents?: number
          release_year: number
          slug: string
          title: string
          track_count?: number
          updated_at?: string
        }
        Update: {
          artist?: string
          cover_art_url?: string | null
          created_at?: string
          credits?: string | null
          description?: string | null
          id?: string
          is_public?: boolean
          price_cents?: number
          release_year?: number
          slug?: string
          title?: string
          track_count?: number
          updated_at?: string
        }
        Relationships: []
      }
      analytics_events: {
        Row: {
          campaign: string | null
          content: string | null
          device: NonNullable<Json>
          event_id: string
          event_type: string
          geo: NonNullable<Json>
          id: number
          medium: string | null
          metrics: NonNullable<Json>
          path: string | null
          props: NonNullable<Json>
          received_at: string
          referrer: string | null
          session_id: string | null
          site_id: string
          source: string | null
          term: string | null
          title: string | null
          ts: string
          url: string | null
          user_agent_hash: string | null
          visitor_id: string | null
        }
        ComputedFields: never
        Insert: {
          campaign?: string | null
          content?: string | null
          device?: NonNullable<Json>
          event_id: string
          event_type: string
          geo?: NonNullable<Json>
          id?: number
          medium?: string | null
          metrics?: NonNullable<Json>
          path?: string | null
          props?: NonNullable<Json>
          received_at?: string
          referrer?: string | null
          session_id?: string | null
          site_id?: string
          source?: string | null
          term?: string | null
          title?: string | null
          ts?: string
          url?: string | null
          user_agent_hash?: string | null
          visitor_id?: string | null
        }
        Update: {
          campaign?: string | null
          content?: string | null
          device?: NonNullable<Json>
          event_id?: string
          event_type?: string
          geo?: NonNullable<Json>
          id?: number
          medium?: string | null
          metrics?: NonNullable<Json>
          path?: string | null
          props?: NonNullable<Json>
          received_at?: string
          referrer?: string | null
          session_id?: string | null
          site_id?: string
          source?: string | null
          term?: string | null
          title?: string | null
          ts?: string
          url?: string | null
          user_agent_hash?: string | null
          visitor_id?: string | null
        }
        Relationships: []
      }
      api_key_usage: {
        Row: {
          duration_ms: number | null
          endpoint: string
          id: number
          ip: string | null
          key_id: string | null
          method: string
          status: number
          ts: string
          user_agent: string | null
        }
        ComputedFields: never
        Insert: {
          duration_ms?: number | null
          endpoint: string
          id?: number
          ip?: string | null
          key_id?: string | null
          method: string
          status: number
          ts?: string
          user_agent?: string | null
        }
        Update: {
          duration_ms?: number | null
          endpoint?: string
          id?: number
          ip?: string | null
          key_id?: string | null
          method?: string
          status?: number
          ts?: string
          user_agent?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "api_key_usage_key_id_fkey"
            columns: ["key_id"]
            isOneToOne: false
            referencedRelation: "api_keys"
            referencedColumns: ["id"]
          },
        ]
      }
      api_keys: {
        Row: {
          created_at: string
          created_by: string | null
          expires_at: string | null
          id: string
          key_hash: string
          key_prefix: string
          last_used_at: string | null
          name: string
          owner_site: string | null
          rate_limit_per_min: number
          revoked_at: string | null
          scopes: string[]
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string | null
          expires_at?: string | null
          id?: string
          key_hash: string
          key_prefix: string
          last_used_at?: string | null
          name: string
          owner_site?: string | null
          rate_limit_per_min?: number
          revoked_at?: string | null
          scopes?: string[]
          updated_at?: string
        }
        Update: {
          created_at?: string
          created_by?: string | null
          expires_at?: string | null
          id?: string
          key_hash?: string
          key_prefix?: string
          last_used_at?: string | null
          name?: string
          owner_site?: string | null
          rate_limit_per_min?: number
          revoked_at?: string | null
          scopes?: string[]
          updated_at?: string
        }
        Relationships: []
      }
      api_webhooks: {
        Row: {
          active: boolean
          created_at: string
          events: string[]
          id: string
          key_id: string | null
          secret: string
          target_url: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          created_at?: string
          events?: string[]
          id?: string
          key_id?: string | null
          secret: string
          target_url: string
          updated_at?: string
        }
        Update: {
          active?: boolean
          created_at?: string
          events?: string[]
          id?: string
          key_id?: string | null
          secret?: string
          target_url?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "api_webhooks_key_id_fkey"
            columns: ["key_id"]
            isOneToOne: false
            referencedRelation: "api_keys"
            referencedColumns: ["id"]
          },
        ]
      }
      booking_requests: {
        Row: {
          admin_notes: string | null
          booking_type: Database["public"]["Enums"]["booking_type"]
          city: string | null
          created_at: string
          email: string
          event_date: string | null
          id: string
          message: string | null
          name: string
          phone: string | null
          status: Database["public"]["Enums"]["booking_status"]
          updated_at: string
          venue: string | null
        }
        ComputedFields: never
        Insert: {
          admin_notes?: string | null
          booking_type?: Database["public"]["Enums"]["booking_type"]
          city?: string | null
          created_at?: string
          email: string
          event_date?: string | null
          id?: string
          message?: string | null
          name: string
          phone?: string | null
          status?: Database["public"]["Enums"]["booking_status"]
          updated_at?: string
          venue?: string | null
        }
        Update: {
          admin_notes?: string | null
          booking_type?: Database["public"]["Enums"]["booking_type"]
          city?: string | null
          created_at?: string
          email?: string
          event_date?: string | null
          id?: string
          message?: string | null
          name?: string
          phone?: string | null
          status?: Database["public"]["Enums"]["booking_status"]
          updated_at?: string
          venue?: string | null
        }
        Relationships: []
      }
      email_send_log: {
        Row: {
          created_at: string
          error_message: string | null
          id: string
          message_id: string | null
          metadata: Json | null
          recipient_email: string
          status: string
          template_name: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          error_message?: string | null
          id?: string
          message_id?: string | null
          metadata?: Json | null
          recipient_email: string
          status: string
          template_name: string
        }
        Update: {
          created_at?: string
          error_message?: string | null
          id?: string
          message_id?: string | null
          metadata?: Json | null
          recipient_email?: string
          status?: string
          template_name?: string
        }
        Relationships: []
      }
      email_send_state: {
        Row: {
          auth_email_ttl_minutes: number
          batch_size: number
          id: number
          retry_after_until: string | null
          send_delay_ms: number
          transactional_email_ttl_minutes: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          auth_email_ttl_minutes?: number
          batch_size?: number
          id?: number
          retry_after_until?: string | null
          send_delay_ms?: number
          transactional_email_ttl_minutes?: number
          updated_at?: string
        }
        Update: {
          auth_email_ttl_minutes?: number
          batch_size?: number
          id?: number
          retry_after_until?: string | null
          send_delay_ms?: number
          transactional_email_ttl_minutes?: number
          updated_at?: string
        }
        Relationships: []
      }
      email_unsubscribe_tokens: {
        Row: {
          created_at: string
          email: string
          id: string
          token: string
          used_at: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          email: string
          id?: string
          token: string
          used_at?: string | null
        }
        Update: {
          created_at?: string
          email?: string
          id?: string
          token?: string
          used_at?: string | null
        }
        Relationships: []
      }
      fan_signups: {
        Row: {
          city: string | null
          created_at: string
          email: string
          favorite_song: string | null
          id: string
          name: string | null
          source_page: string | null
        }
        ComputedFields: never
        Insert: {
          city?: string | null
          created_at?: string
          email: string
          favorite_song?: string | null
          id?: string
          name?: string | null
          source_page?: string | null
        }
        Update: {
          city?: string | null
          created_at?: string
          email?: string
          favorite_song?: string | null
          id?: string
          name?: string | null
          source_page?: string | null
        }
        Relationships: []
      }
      legends_marketing_content: {
        Row: {
          author: string
          body: string
          category: string
          excerpt: string
          id: string
          image_url: string
          kind: string
          links: NonNullable<Json>
          published_at: string | null
          reviewed: boolean
          seo_description: string
          seo_title: string
          slug: string
          sources: string[]
          status: string
          tags: string[]
          title: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          author?: string
          body?: string
          category?: string
          excerpt?: string
          id?: string
          image_url?: string
          kind: string
          links?: NonNullable<Json>
          published_at?: string | null
          reviewed?: boolean
          seo_description?: string
          seo_title?: string
          slug: string
          sources?: string[]
          status?: string
          tags?: string[]
          title: string
          updated_at?: string
        }
        Update: {
          author?: string
          body?: string
          category?: string
          excerpt?: string
          id?: string
          image_url?: string
          kind?: string
          links?: NonNullable<Json>
          published_at?: string | null
          reviewed?: boolean
          seo_description?: string
          seo_title?: string
          slug?: string
          sources?: string[]
          status?: string
          tags?: string[]
          title?: string
          updated_at?: string
        }
        Relationships: []
      }
      legends_marketing_workspace: {
        Row: {
          data: NonNullable<Json>
          id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          data?: NonNullable<Json>
          id: string
          updated_at?: string
        }
        Update: {
          data?: NonNullable<Json>
          id?: string
          updated_at?: string
        }
        Relationships: []
      }
      legends_players: {
        Row: {
          badges: string[]
          best: number
          coins_spent: number
          collection: string[]
          day: string
          last_board: Json | null
          last_spin_at: string | null
          paid_spins: number
          power_active: string | null
          power_charge: number
          power_left: number
          spins_today: number
          total_spins: number
          unlocks: string[]
          updated_at: string
          user_id: string
          welcome_left: number
          xp: number
        }
        ComputedFields: never
        Insert: {
          badges?: string[]
          best?: number
          coins_spent?: number
          collection?: string[]
          day?: string
          last_board?: Json | null
          last_spin_at?: string | null
          paid_spins?: number
          power_active?: string | null
          power_charge?: number
          power_left?: number
          spins_today?: number
          total_spins?: number
          unlocks?: string[]
          updated_at?: string
          user_id: string
          welcome_left?: number
          xp?: number
        }
        Update: {
          badges?: string[]
          best?: number
          coins_spent?: number
          collection?: string[]
          day?: string
          last_board?: Json | null
          last_spin_at?: string | null
          paid_spins?: number
          power_active?: string | null
          power_charge?: number
          power_left?: number
          spins_today?: number
          total_spins?: number
          unlocks?: string[]
          updated_at?: string
          user_id?: string
          welcome_left?: number
          xp?: number
        }
        Relationships: []
      }
      legends_redemptions: {
        Row: {
          cost: number
          created_at: string
          id: string
          item_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          cost: number
          created_at?: string
          id?: string
          item_id: string
          user_id: string
        }
        Update: {
          cost?: number
          created_at?: string
          id?: string
          item_id?: string
          user_id?: string
        }
        Relationships: []
      }
      legends_spin_purchases: {
        Row: {
          amount_cents: number
          created_at: string
          id: string
          pack: string
          paid_at: string | null
          paypal_capture_id: string | null
          paypal_order_id: string
          spins: number
          status: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          amount_cents?: number
          created_at?: string
          id?: string
          pack?: string
          paid_at?: string | null
          paypal_capture_id?: string | null
          paypal_order_id: string
          spins?: number
          status?: string
          user_id: string
        }
        Update: {
          amount_cents?: number
          created_at?: string
          id?: string
          pack?: string
          paid_at?: string | null
          paypal_capture_id?: string | null
          paypal_order_id?: string
          spins?: number
          status?: string
          user_id?: string
        }
        Relationships: []
      }
      legends_spins: {
        Row: {
          board: NonNullable<Json>
          created_at: string
          id: string
          idempotency_key: string
          result: NonNullable<Json>
          source: string
          user_id: string
          wins: NonNullable<Json>
          xp: number
        }
        ComputedFields: never
        Insert: {
          board: NonNullable<Json>
          created_at?: string
          id?: string
          idempotency_key: string
          result: NonNullable<Json>
          source: string
          user_id: string
          wins: NonNullable<Json>
          xp: number
        }
        Update: {
          board?: NonNullable<Json>
          created_at?: string
          id?: string
          idempotency_key?: string
          result?: NonNullable<Json>
          source?: string
          user_id?: string
          wins?: NonNullable<Json>
          xp?: number
        }
        Relationships: []
      }
      legends_vault_purchases: {
        Row: {
          amount_cents: number
          created_at: string
          currency: string
          id: string
          item_id: string
          paid_at: string | null
          paypal_capture_id: string | null
          paypal_order_id: string | null
          status: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          amount_cents?: number
          created_at?: string
          currency?: string
          id?: string
          item_id: string
          paid_at?: string | null
          paypal_capture_id?: string | null
          paypal_order_id?: string | null
          status?: string
          user_id: string
        }
        Update: {
          amount_cents?: number
          created_at?: string
          currency?: string
          id?: string
          item_id?: string
          paid_at?: string | null
          paypal_capture_id?: string | null
          paypal_order_id?: string | null
          status?: string
          user_id?: string
        }
        Relationships: []
      }
      merch_orders: {
        Row: {
          created_at: string
          currency: string
          customer_name: string
          email: string
          error_detail: string | null
          id: string
          items: NonNullable<Json>
          paypal_capture_id: string | null
          paypal_order_id: string
          printful_order_id: string | null
          printful_status: string | null
          shipping_address: NonNullable<Json>
          shipping_cents: number
          status: string
          subtotal_cents: number
          total_cents: number
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          currency?: string
          customer_name: string
          email: string
          error_detail?: string | null
          id?: string
          items: NonNullable<Json>
          paypal_capture_id?: string | null
          paypal_order_id: string
          printful_order_id?: string | null
          printful_status?: string | null
          shipping_address: NonNullable<Json>
          shipping_cents: number
          status?: string
          subtotal_cents: number
          total_cents: number
        }
        Update: {
          created_at?: string
          currency?: string
          customer_name?: string
          email?: string
          error_detail?: string | null
          id?: string
          items?: NonNullable<Json>
          paypal_capture_id?: string | null
          paypal_order_id?: string
          printful_order_id?: string | null
          printful_status?: string | null
          shipping_address?: NonNullable<Json>
          shipping_cents?: number
          status?: string
          subtotal_cents?: number
          total_cents?: number
        }
        Relationships: []
      }
      newsletter_subscribers: {
        Row: {
          email: string
          id: string
          is_active: boolean
          name: string | null
          source: string | null
          subscribed_at: string
          unsubscribed_at: string | null
        }
        ComputedFields: never
        Insert: {
          email: string
          id?: string
          is_active?: boolean
          name?: string | null
          source?: string | null
          subscribed_at?: string
          unsubscribed_at?: string | null
        }
        Update: {
          email?: string
          id?: string
          is_active?: boolean
          name?: string | null
          source?: string | null
          subscribed_at?: string
          unsubscribed_at?: string | null
        }
        Relationships: []
      }
      profiles: {
        Row: {
          created_at: string
          email: string | null
          full_name: string | null
          id: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          email?: string | null
          full_name?: string | null
          id?: string
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          email?: string | null
          full_name?: string | null
          id?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      purchases: {
        Row: {
          amount_cents: number
          created_at: string
          currency: string
          id: string
          item_id: string
          item_type: Database["public"]["Enums"]["purchase_item_type"]
          paid_at: string | null
          paypal_order_id: string | null
          status: Database["public"]["Enums"]["purchase_status"]
          user_id: string
        }
        ComputedFields: never
        Insert: {
          amount_cents: number
          created_at?: string
          currency?: string
          id?: string
          item_id: string
          item_type: Database["public"]["Enums"]["purchase_item_type"]
          paid_at?: string | null
          paypal_order_id?: string | null
          status?: Database["public"]["Enums"]["purchase_status"]
          user_id: string
        }
        Update: {
          amount_cents?: number
          created_at?: string
          currency?: string
          id?: string
          item_id?: string
          item_type?: Database["public"]["Enums"]["purchase_item_type"]
          paid_at?: string | null
          paypal_order_id?: string | null
          status?: Database["public"]["Enums"]["purchase_status"]
          user_id?: string
        }
        Relationships: []
      }
      release_download_links: {
        Row: {
          created_at: string
          download_count: number
          expires_at: string
          id: string
          last_downloaded_at: string | null
          request_id: string
          token_hash: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          download_count?: number
          expires_at: string
          id?: string
          last_downloaded_at?: string | null
          request_id: string
          token_hash: string
        }
        Update: {
          created_at?: string
          download_count?: number
          expires_at?: string
          id?: string
          last_downloaded_at?: string | null
          request_id?: string
          token_hash?: string
        }
        Relationships: [
          {
            foreignKeyName: "release_download_links_request_id_fkey"
            columns: ["request_id"]
            isOneToOne: false
            referencedRelation: "release_download_requests"
            referencedColumns: ["id"]
          },
        ]
      }
      release_download_requests: {
        Row: {
          created_at: string
          email: string
          id: string
          marketing_consent: boolean
          marketing_consent_at: string | null
          release_slug: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          email: string
          id?: string
          marketing_consent?: boolean
          marketing_consent_at?: string | null
          release_slug: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          email?: string
          id?: string
          marketing_consent?: boolean
          marketing_consent_at?: string | null
          release_slug?: string
          updated_at?: string
        }
        Relationships: []
      }
      share_events: {
        Row: {
          content_title: string | null
          content_type: string
          created_at: string
          id: string
          platform: string
          slug: string | null
        }
        ComputedFields: never
        Insert: {
          content_title?: string | null
          content_type?: string
          created_at?: string
          id?: string
          platform: string
          slug?: string | null
        }
        Update: {
          content_title?: string | null
          content_type?: string
          created_at?: string
          id?: string
          platform?: string
          slug?: string | null
        }
        Relationships: []
      }
      stream_logs: {
        Row: {
          created_at: string
          id: string
          page_path: string | null
          seconds_listened: number
          session_id: string
          streamed_date: string
          track_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          page_path?: string | null
          seconds_listened: number
          session_id: string
          streamed_date?: string
          track_id: string
        }
        Update: {
          created_at?: string
          id?: string
          page_path?: string | null
          seconds_listened?: number
          session_id?: string
          streamed_date?: string
          track_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "stream_logs_track_id_fkey"
            columns: ["track_id"]
            isOneToOne: false
            referencedRelation: "tracks"
            referencedColumns: ["id"]
          },
        ]
      }
      suppressed_emails: {
        Row: {
          created_at: string
          email: string
          id: string
          metadata: Json | null
          reason: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          email: string
          id?: string
          metadata?: Json | null
          reason: string
        }
        Update: {
          created_at?: string
          email?: string
          id?: string
          metadata?: Json | null
          reason?: string
        }
        Relationships: []
      }
      tracks: {
        Row: {
          album_id: string | null
          apple_music_url: string | null
          artist: string
          audio_url: string | null
          cover_art_url: string | null
          created_at: string
          credits: string | null
          duration: number
          explicit: boolean
          featured_artists: string | null
          free_mp3_bytes: number | null
          free_mp3_sha256: string | null
          id: string
          is_public: boolean
          isrc: string | null
          lyrics: string | null
          play_count: number
          price_cents: number
          producers: string | null
          release_year: number | null
          requires_nft: boolean
          slug: string
          spotify_url: string | null
          story_behind: string | null
          title: string
          track_number: number | null
          updated_at: string
          writers: string | null
        }
        ComputedFields: never
        Insert: {
          album_id?: string | null
          apple_music_url?: string | null
          artist?: string
          audio_url?: string | null
          cover_art_url?: string | null
          created_at?: string
          credits?: string | null
          duration?: number
          explicit?: boolean
          featured_artists?: string | null
          free_mp3_bytes?: number | null
          free_mp3_sha256?: string | null
          id?: string
          is_public?: boolean
          isrc?: string | null
          lyrics?: string | null
          play_count?: number
          price_cents?: number
          producers?: string | null
          release_year?: number | null
          requires_nft?: boolean
          slug: string
          spotify_url?: string | null
          story_behind?: string | null
          title: string
          track_number?: number | null
          updated_at?: string
          writers?: string | null
        }
        Update: {
          album_id?: string | null
          apple_music_url?: string | null
          artist?: string
          audio_url?: string | null
          cover_art_url?: string | null
          created_at?: string
          credits?: string | null
          duration?: number
          explicit?: boolean
          featured_artists?: string | null
          free_mp3_bytes?: number | null
          free_mp3_sha256?: string | null
          id?: string
          is_public?: boolean
          isrc?: string | null
          lyrics?: string | null
          play_count?: number
          price_cents?: number
          producers?: string | null
          release_year?: number | null
          requires_nft?: boolean
          slug?: string
          spotify_url?: string | null
          story_behind?: string | null
          title?: string
          track_number?: number | null
          updated_at?: string
          writers?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "tracks_album_id_fkey"
            columns: ["album_id"]
            isOneToOne: false
            referencedRelation: "albums"
            referencedColumns: ["id"]
          },
        ]
      }
      user_roles: {
        Row: {
          created_at: string
          id: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          role?: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          role?: Database["public"]["Enums"]["app_role"]
          user_id?: string
        }
        Relationships: []
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      delete_email: {
        Args: { message_id: number; queue_name: string }
        Returns: boolean
      }
      email_queue_dispatch: {
        Args: Record<PropertyKey, never>
        Returns: undefined
      }
      enqueue_email: {
        Args: { payload: Json; queue_name: string }
        Returns: number
      }
      has_role: {
        Args: {
          _role: Database["public"]["Enums"]["app_role"]
          _user_id: string
        }
        Returns: boolean
      }
      legends_balance: { Args: { _user: string }; Returns: Json }
      legends_commit_play: {
        Args: {
          _board: Json
          _full: number
          _key: string
          _lasts: number
          _outcome: Json
          _picked: boolean
          _power: string
          _user: string
        }
        Returns: Json
      }
      legends_commit_spin: {
        Args: { _board: Json; _key: string; _outcome: Json; _user: string }
        Returns: Json
      }
      legends_credit_purchase: {
        Args: { _capture: string; _order: string; _user: string }
        Returns: Json
      }
      legends_redeem: {
        Args: { _artist: string; _cost: number; _item: string; _user: string }
        Returns: Json
      }
      legends_spent_today: { Args: { _user: string }; Returns: number }
      legends_vault_credit: {
        Args: { _capture: string; _order: string; _user: string }
        Returns: Json
      }
      move_to_dlq: {
        Args: {
          dlq_name: string
          message_id: number
          payload: Json
          source_queue: string
        }
        Returns: number
      }
      read_email_batch: {
        Args: { batch_size: number; queue_name: string; vt: number }
        Returns: {
          message: Json
          msg_id: number
          read_ct: number
        }[]
      }
    }
    Enums: {
      app_role: "admin" | "user"
      booking_status: "pending" | "confirmed" | "declined" | "completed"
      booking_type: "show" | "feature" | "interview" | "speaking" | "other"
      purchase_item_type: "track" | "album"
      purchase_status: "created" | "paid" | "failed" | "refunded"
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
}

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] &
        DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] &
        DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R
      }
      ? R
      : never
    : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I
      }
      ? I
      : never
    : never

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U
      }
      ? U
      : never
    : never

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    | keyof DefaultSchema["Enums"]
    | { schema: keyof DatabaseWithoutInternals },
  EnumName extends (DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never) = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never) = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never

export const Constants = {
  public: {
    Enums: {
      app_role: ["admin", "user"],
      booking_status: ["pending", "confirmed", "declined", "completed"],
      booking_type: ["show", "feature", "interview", "speaking", "other"],
      purchase_item_type: ["track", "album"],
      purchase_status: ["created", "paid", "failed", "refunded"],
    },
  },
} as const
