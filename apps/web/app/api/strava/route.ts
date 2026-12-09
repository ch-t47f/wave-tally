/**
 * Placeholder for Strava link import. The server will resolve a Strava activity link to its
 * TCX/GPS stream and return it for in-browser analysis. Details to follow.
 */
export async function POST() {
  return Response.json({ error: 'Importing from Strava is not available yet.' }, { status: 501 });
}
