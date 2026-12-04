/** Site-wide facts. Everything a visitor needs to reach Ali lives here. */
export const site = {
  name: "Ali Pitres",
  role: "Mechanical engineering student and designer in Brno",
  email: "alipitres@gmail.com",
  nav: [
    { label: "work", href: "/#work" },
    { label: "about", href: "/#about" },
    { label: "gallery", href: "/gallery" },
    { label: "contact", href: "#contact" },
  ],
} as const;
