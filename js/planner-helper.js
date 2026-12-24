/* The planner's helper: a worker that makes the rivals' plans on another processor core. planner.js starts it and sends the questions.
   It loads the same scripts as the page, those without anything to draw, so that a plan comes out the same as it would there.

   in: { scripts }        once, first of all: their addresses              out: { ready: true }
       { course }         the course being raced
       a survey           as in planner.js, with a ticket                  out: { ticket, plan } */
const own = {};                                                    // lines that belong to one racer
onmessage = ({ data: q }) => {
  if (q.scripts) { importScripts(...q.scripts); postMessage({ ready: true }); return; }
  if (q.course) { if (Track.id !== q.course) Track.use(q.course); return; }
  if (q.way) q.follow = 'who' in q.way ? (q.way.own ? own[q.way.who] = Planner.prepare(q.way.own) : own[q.way.who]) : Planner.shared(q.way);
  postMessage({ ticket: q.ticket, plan: Planner.plan(q) });
};
