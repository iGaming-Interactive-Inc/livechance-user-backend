export default (sequelize, DataTypes) => {
  const GameCategory = sequelize.define('GameCategory', {
    id: {
      autoIncrement: true,
      type: DataTypes.BIGINT,
      primaryKey: true,
      allowNull: false
    },
    gameCategory: {
      type: DataTypes.STRING,
      allowNull: true
    },
    type: {
      type: DataTypes.STRING,
      allowNull: true
    },
    status: {
      type: DataTypes.BOOLEAN,
      allowNull: false,
      defaultValue: true
    },
    image: {
      type: DataTypes.STRING,
      allowNull: true
    },
    sortOrder: {
      type: DataTypes.INTEGER,
      allowNull: true
    },
    isVisible: {
      type: DataTypes.BOOLEAN,
      allowNull: true,
      defaultValue: false
    }
  }, {
    sequelize,
    underscored: true,
    tableName: 'game_category',
    schema: 'public',
    timestamps: true,
    indexes: [
      {
        name: 'game_category_pkey',
        unique: true,
        fields: [
          { name: 'id' }
        ]
      },
      {
        name: 'index_game_category_on_status',
        fields: [
          { name: 'status' }
        ]
      },
      {
        name: 'index_game_category_on_sort_order',
        fields: [
          { name: 'sort_order' }
        ]
      }
    ]
  })

  GameCategory.associate = models => {
    GameCategory.hasMany(models.CasinoGame, {
      foreignKey: 'gameCategoryId',
      as: 'casinoGame'
    })
  }
  return GameCategory
}
