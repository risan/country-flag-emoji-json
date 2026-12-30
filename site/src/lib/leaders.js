// The rows of the leaders on a country page. One person, or the same people, in both offices make one row.
export function leaderRows({ headOfState, headOfGovernment }) {
  const ids = (holders) => holders.map((holder) => holder.id).join();

  if (headOfState.length && ids(headOfState) === ids(headOfGovernment)) {
    return [{ office: 'both', holders: headOfState }];
  }

  return [
    { office: 'state', holders: headOfState },
    { office: 'government', holders: headOfGovernment },
  ].filter((row) => row.holders.length);
}
