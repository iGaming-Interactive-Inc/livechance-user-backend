export default (sequelize, DataTypes) => {
  const GameImage = sequelize.define('GameImage', {
    id: {
      autoIncrement: true,
      type: DataTypes.BIGINT,
      allowNull: false,
      primaryKey: true
    },
    gameId: {
      allowNull: true,
      type: DataTypes.BIGINT
    },
    imageUrl: {
      type: DataTypes.STRING,
      allowNull: true
    },
    name: {
      type: DataTypes.STRING,
      allowNull: true
    },
    enabled: {
      type: DataTypes.BOOLEAN,
      allowNull: true
    }
  }, {
    sequelize,
    underscored: true,
    tableName: 'game_images',
    schema: 'public',
    timestamps: true
  })

  GameImage.associate = function (models) {
    GameImage.belongsTo(models.Game, { as: 'game', foreignKey: 'gameId' })
  }

  return GameImage
}
