(function attachLanShareUploadCoordinator(global) {
  function createLanShareUploadCoordinator(options = {}) {
    const concurrency = Number.isInteger(options.concurrency) && options.concurrency > 0
      ? options.concurrency
      : 3;

    async function run(tasks, worker) {
      const taskList = Array.isArray(tasks) ? tasks : [];
      const results = new Array(taskList.length);
      let cursor = 0;

      async function consume() {
        while (cursor < taskList.length) {
          const index = cursor;
          cursor += 1;

          try {
            results[index] = {
              status: 'fulfilled',
              value: await worker(taskList[index], index),
            };
          } catch (error) {
            results[index] = {
              status: 'rejected',
              reason: error,
            };
          }
        }
      }

      const workers = Array.from({ length: Math.min(concurrency, taskList.length) }, () => consume());
      await Promise.all(workers);
      return results;
    }

    return {
      run,
    };
  }

  global.createLanShareUploadCoordinator = createLanShareUploadCoordinator;
}(window));
