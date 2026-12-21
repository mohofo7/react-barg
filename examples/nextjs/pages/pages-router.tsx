import { FiltersSheet } from '../FiltersSheet';
import '../sheet.css';

// Pages Router: rendered on the server, hydrated on the client.
export default function PagesRouter() {
  return (
    <main>
      <h1>Pages Router</h1>
      <FiltersSheet />
    </main>
  );
}
