import "./styles.css";

export const metadata = {
  title: "Quiz Night",
  description: "Lobby-based quiz with room codes"
};

export default function RootLayout({ children }) {
  return (
    <html lang="en">
      <body>
        <div className="container">{children}</div>
      </body>
    </html>
  );
}
