import "@fontsource-variable/manrope";
import "./style.css";
export const metadata = {
  title: "BhuiyanLab · Software Studio",
  description:
    "Custom websites, mobile apps and managed commerce software from Bangladesh.",
};
export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
