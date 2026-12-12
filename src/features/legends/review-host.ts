/** Exact project previews only. This chooses review controls, never account or administrator access. */
export const isLegendsReviewHost=(hostname:string)=>
  /^id-preview(?:-[a-z0-9]+)?--7f352d5d-72a0-4b6c-adeb-d26f44fc0b6c\.lovable\.app$/.test(hostname.toLowerCase())||
  /^7f352d5d-72a0-4b6c-adeb-d26f44fc0b6c(?:-thr-[a-z0-9-]+)?\.lovableproject\.com$/.test(hostname.toLowerCase());
