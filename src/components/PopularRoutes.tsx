import { ArrowRight } from 'lucide-react';
import { Link } from 'react-router-dom';
import { routeSummaries } from '@/lib/public-timetables';

const routes = routeSummaries.filter(route => ['chandigarh-to-delhi', 'delhi-to-ludhiana', 'gurugram-to-hisar', 'bhiwani-to-delhi'].includes(route.slug));

export default function PopularRoutes() {
  return <section className="popular" aria-labelledby="explore-routes-heading">
    <h2 id="explore-routes-heading">Explore routes</h2>
    <ul>
      {routes.map(({ from, to, path }) => <li key={path}>
        <Link to={path}>
          <span>{from}</span>
          <ArrowRight aria-hidden="true" />
          <span className="sr-only"> to </span>
          <span>{to}</span>
        </Link>
      </li>)}
    </ul>
    <Link to="/routes">Browse all route timetables <ArrowRight aria-hidden="true" /></Link>
  </section>;
}
