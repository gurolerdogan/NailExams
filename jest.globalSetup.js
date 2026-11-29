// Run every test in UK time (our students' timezone) so DST edges are real,
// whatever the developer machine's zone is. Workers inherit this env var.
module.exports = async () => {
  process.env.TZ = 'Europe/London';
};
