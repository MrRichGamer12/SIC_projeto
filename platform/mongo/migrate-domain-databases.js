// Copy legacy sic_platform collections into the three named domain databases.
// This is idempotent and does not delete or modify the source database.
const source = db.getSiblingDB('sic_platform');
const copies = [
  { collection: 'users', database: 'Users' },
  { collection: 'sensors', database: 'Sensors' },
  { collection: 'communities', database: 'Communities' },
  { collection: 'analytics_notes', database: 'Communities' }
];
for (const item of copies) {
  const documents = source.getCollection(item.collection).find().toArray();
  const target = db.getSiblingDB(item.database).getCollection(item.collection);
  if (documents.length) {
    target.bulkWrite(documents.map(document => ({
      replaceOne: { filter: { _id: document._id }, replacement: document, upsert: true }
    })), { ordered: false });
  }
  printjson({
    source: `sic_platform.${item.collection}`,
    target: `${item.database}.${item.collection}`,
    sourceCount: documents.length,
    targetCount: target.countDocuments()
  });
}
