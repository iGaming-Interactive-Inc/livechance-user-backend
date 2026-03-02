'use strict'

export default (sequelize, DataTypes) => {
  const CasinoGame = sequelize.define('CasinoGame', {
    id: {
      autoIncrement: true,
      type: DataTypes.BIGINT,
      primaryKey: true,
      unique: true
    },
    uuid: {
      allowNull: true,
      type: DataTypes.UUID
    },
    title: {
      type: DataTypes.STRING,
      allowNull: false
    },
    image: {
      type: DataTypes.STRING,
      allowNull: true
    },
    gameCategoryId: {
      type: DataTypes.INTEGER,
      allowNull: true,
      references: {
        model: 'game_category',
        key: 'id'
      }
    },
    providerTypeId: {
      type: DataTypes.INTEGER,
      allowNull: false,
      defaultValue: 4
    },
    gameName: {
      type: DataTypes.STRING,
      allowNull: true
    },
    gameCode: {
      type: DataTypes.STRING,
      allowNull: true
    },
    hasDemo: {
      type: DataTypes.BOOLEAN,
      allowNull: true,
      defaultValue: false
    },
    similarGameCategory: {
      type: DataTypes.STRING,
      allowNull: true
    },
    providerId: {
      type: DataTypes.BIGINT,
      allowNull: true
    },
    gameAggregatorId: {
      type: DataTypes.BIGINT,
      allowNull: true
    },
    status: {
      type: DataTypes.BOOLEAN,
      allowNull: false,
      defaultValue: true
    },
    rtp: {
      type: DataTypes.STRING,
      allowNull: true
    },
    volatility: {
      type: DataTypes.BIGINT,
      allowNull: true
    },
    hitRatio: {
      type: DataTypes.STRING,
      allowNull: true
    },
    features: {
      type: DataTypes.JSONB,
      allowNull: true
    },
    themes: {
      type: DataTypes.JSONB,
      allowNull: true
    },
    bonusTypes: {
      type: DataTypes.JSONB,
      allowNull: true
    },
    releaseDate: {
      type: DataTypes.STRING,
      allowNull: true
    },
    deprecationDate: {
      type: DataTypes.STRING,
      allowNull: true
    },
    sortOrder: {
      type: DataTypes.INTEGER,
      allowNull: true
    }
  }, {
    sequelize,
    underscored: true,
    tableName: 'casino_game',
    schema: 'public',
    timestamps: true,
    indexes: [
      {
        name: 'casino_game_pkey',
        unique: true,
        fields: [
          { name: 'id' }
        ]
      },
      {
        name: 'index_casino_game_on_game_code',
        fields: [
          { name: 'game_code' }
        ]
      },
      {
        name: 'index_casino_game_on_provider_id',
        fields: [
          { name: 'provider_id' }
        ]
      },
      {
        name: 'index_casino_game_on_game_category_id',
        fields: [
          { name: 'game_category_id' }
        ]
      },
      {
        name: 'index_casino_game_on_game_aggregator_id',
        fields: [
          { name: 'game_aggregator_id' }
        ]
      },
      {
        name: 'index_casino_game_on_status',
        fields: [
          { name: 'status' }
        ]
      }
    ]
  })
  CasinoGame.associate = function (model) {
    CasinoGame.belongsTo(model.GameAggregator, {
      foreignKey: 'gameAggregatorId',
      as: 'aggregator'
    })
    CasinoGame.belongsTo(model.GameProvider, {
      foreignKey: 'providerId',
      as: 'provider'
    })
    CasinoGame.belongsTo(model.GameCategory, {
      foreignKey: 'gameCategoryId',
      as: 'gameCategory'
    })
  }

  return CasinoGame
}
