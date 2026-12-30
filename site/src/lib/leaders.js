// The rows of the leaders on a country page. Two offices make one row only when they have the same people since the same
// dates. An office without a proven holder keeps its row, and the page says so.
export function leaderRows({ headOfState, headOfGovernment }) {
  if (headOfState.length && JSON.stringify(headOfState) === JSON.stringify(headOfGovernment)) {
    return [{ office: 'both', holders: headOfState }];
  }

  return [
    { office: 'state', holders: headOfState },
    { office: 'government', holders: headOfGovernment },
  ];
}
