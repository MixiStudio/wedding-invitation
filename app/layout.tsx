import type { Metadata } from "next";
import { Great_Vibes, Cormorant_Garamond, Montserrat } from "next/font/google";
import "./globals.css";
const script=Great_Vibes({subsets:["latin"],weight:"400",variable:"--font-script"});
const serif=Cormorant_Garamond({subsets:["latin"],weight:["400","500","600"],style:["normal","italic"],variable:"--font-serif"});
const sans=Montserrat({subsets:["latin"],weight:["300","400","500","600"],variable:"--font-sans"});
export const metadata:Metadata={title:"Undangan Pernikahan",description:"Sebuah hari istimewa untuk dirayakan bersama."};
export default function RootLayout({children}:{children:React.ReactNode}){return <html lang="id"><body className={script.variable+" "+serif.variable+" "+sans.variable}>{children}</body></html>}