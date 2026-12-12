// src/lib/destinationImages.ts
const DESTINATION_PHOTO_MAP: Record<string, string> = {
  kashmir:
    "https://images.unsplash.com/photo-1595815771614-ade9d652a65d?auto=format&fit=crop&w=1200&q=80",
  goa:
    "https://images.unsplash.com/photo-1512343879784-a960bf40e7f2?auto=format&fit=crop&w=1200&q=80",
  manali:
    "https://images.unsplash.com/photo-1626621341517-bbf3d9990a23?auto=format&fit=crop&w=1200&q=80",
  "jaipur-udaipur":
    "https://images.unsplash.com/photo-1599661046289-e31897846e41?auto=format&fit=crop&w=1200&q=80",
  kerala:
    "https://images.unsplash.com/photo-1602216056096-3b40cc0c9944?auto=format&fit=crop&w=1200&q=80",
  "leh-ladakh":
    "https://images.unsplash.com/photo-1581793745862-99fde7fa73d2?auto=format&fit=crop&w=1200&q=80",
  "darjeeling-gangtok":
    "https://images.unsplash.com/photo-1544735716-392fe2489ffa?auto=format&fit=crop&w=1200&q=80",
  "andaman-islands":
    "https://images.unsplash.com/photo-1589394815804-964ed0be2eb5?auto=format&fit=crop&w=1200&q=80",
  rishikesh:
    "https://commons.wikimedia.org/wiki/Special:FilePath/Lakshman_Jhula,_Rishikesh,_Uttarakhand,_India.jpg?width=1200",
  varanasi:
    "https://commons.wikimedia.org/wiki/Special:FilePath/Dashashwamedh_Ghat_Varanasi.jpg?width=1200",
  meghalaya:
    "https://commons.wikimedia.org/wiki/Special:FilePath/Double_decker_living_root_bridge_02.jpg?width=1200",
  "spiti-valley":
    "https://commons.wikimedia.org/wiki/Special:FilePath/Key_Monastery_Spiti.jpg?width=1200",
  "coorg-wayanad":
    "https://commons.wikimedia.org/wiki/Special:FilePath/Wayanad_tea_plantations_and_forests_Kerala_India.jpg?width=1200",
  "hampi-gokarna":
    "https://commons.wikimedia.org/wiki/Special:FilePath/Stone_Chariot_View,_Hampi.jpg?width=1200",
  "rann-of-kutch":
    "https://commons.wikimedia.org/wiki/Special:FilePath/White_Rann_of_Kutch.jpg?width=1200",
  nagaland:
    "https://commons.wikimedia.org/wiki/Special:FilePath/Dzukou_valley_in_the_Nagaland-Manipur_border.jpg?width=1200",
};

const FALLBACK_DESTINATION_PHOTO =
  "https://images.unsplash.com/photo-1524492412937-b28074a5d7da?auto=format&fit=crop&w=1200&q=80";

export function resolveDestinationImage(dest: {
  image_url?: string | null;
  image_key?: string | null;
  slug?: string | null;
}): string {
  const uploaded = (dest.image_url || "").trim();
  if (uploaded) return uploaded;

  const key = (dest.image_key || dest.slug || "").trim().toLowerCase();
  return DESTINATION_PHOTO_MAP[key] || FALLBACK_DESTINATION_PHOTO;
}
