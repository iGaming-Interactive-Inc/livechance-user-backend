// user/backend/src/db/models/restrictedWord.model.js
export default (sequelize, DataTypes) => {
  const RestrictedWord = sequelize.define('RestrictedWord', {
    id: {
      type: DataTypes.BIGINT,
      autoIncrement: true,
      primaryKey: true,
      allowNull: false
    },
    word: {
      type: DataTypes.STRING,
      allowNull: false
    },
    category: {
      type: DataTypes.STRING,
      allowNull: true
    },
    createdAt: {
      type: DataTypes.DATE,
      allowNull: false,
      field: 'created_at'
    },
    updatedAt: {
      type: DataTypes.DATE,
      allowNull: false,
      field: 'updated_at'
    }
  }, {
    sequelize,
    tableName: 'restricted_words',
    schema: 'public',
    timestamps: true
  })
  return RestrictedWord
}
