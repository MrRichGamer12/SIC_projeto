const members = ['mongo1:27017', 'mongo2:27017', 'mongo3:27017'];
for (const host of members) {
  let reachable = false;
  for (let attempt = 0; attempt < 60; attempt++) {
    try {
      new Mongo(host).getDB('admin').runCommand({ ping: 1 });
      reachable = true;
      break;
    } catch (error) {
      sleep(2000);
    }
  }
  if (!reachable) throw new Error(`MongoDB node ${host} did not become reachable`);
}
try {
  rs.status();
  print('Replica set already initialized');
} catch (error) {
  const result = rs.initiate({
    _id: 'rs0',
    members: members.map((host, _id) => ({ _id, host }))
  });
  printjson(result);
}
