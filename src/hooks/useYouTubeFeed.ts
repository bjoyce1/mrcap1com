import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";

export interface YouTubeVideo {
  id: string;
  title: string;
  description: string;
  thumbnail: string;
  publishedAt: string;
  viewCount: string;
  duration: string;
}

/** The @mrcap1 channel's uploads, through the youtube-videos edge function. */
export function useYouTubeFeed() {
  return useQuery<YouTubeVideo[]>({
    queryKey: ["youtube-feed"],
    queryFn: async () => {
      const { data, error } = await supabase.functions.invoke("youtube-videos");
      if (error) throw error;
      return (data?.videos ?? []) as YouTubeVideo[];
    },
    staleTime: 30 * 60 * 1000,
    refetchOnWindowFocus: false,
  });
}
