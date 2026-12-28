import Protection from "./protection";
import Tracker from "./tracker";
import "@fontsource-variable/manrope";
import "./style.css";
export const metadata = {
  title: "BhuiyanLab · Software Studio",
  other: {
    copyright:
      "© BhuiyanLab. All rights reserved. No unauthorized copying or AI training.",
  },
  description:
    "Custom websites, mobile apps and managed commerce software from Bangladesh.",
};
export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>
        <Protection />
        <Tracker />
        {children}
        <div className="studioCredit">
          Developed by <a href="https://bhuiyanlab.com">BhuiyanLab</a>
        </div>
      </body>
    </html>
  );
}
